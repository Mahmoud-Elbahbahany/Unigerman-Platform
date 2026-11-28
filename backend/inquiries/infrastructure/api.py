from django.db import transaction
from rest_framework.authentication import SessionAuthentication
from rest_framework.permissions import AllowAny
from rest_framework.response import Response
from rest_framework.views import APIView

from inquiries.application.submit_inquiry import InquiryRejected, submit
from inquiries.infrastructure.rate_limit import client_address, too_many
from inquiries.infrastructure.tasks import dispatch_inquiry_notification


class ContactView(APIView):
    authentication_classes = [SessionAuthentication]
    permission_classes = [AllowAny]

    def post(self, request):
        if too_many(client_address(request)):
            return Response(
                {"detail": "Please wait before sending another inquiry."},
                status=429,
                headers={"Retry-After": "600"},
            )
        payload = request.data if isinstance(request.data, dict) else {}
        if str(payload.get("companyWebsite") or "").strip():
            return Response({"status": "received"}, status=201)
        try:
            inquiry = submit(
                name=payload.get("name", ""),
                email=payload.get("email", ""),
                phone=payload.get("phone", ""),
                branch_id=payload.get("branchId", ""),
                service_interest=payload.get("serviceInterest", ""),
                message=payload.get("message", ""),
            )
        except InquiryRejected as exc:
            return Response({"fields": exc.fields}, status=400)
        inquiry_id = str(inquiry.id)
        transaction.on_commit(lambda: dispatch_inquiry_notification.delay(inquiry_id))
        return Response({"status": "received"}, status=201)
