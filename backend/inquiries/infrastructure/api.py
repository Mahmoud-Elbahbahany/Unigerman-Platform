from django.db import transaction
from rest_framework.authentication import SessionAuthentication
from rest_framework.permissions import IsAuthenticated
from rest_framework.response import Response
from rest_framework.views import APIView

from inquiries.application.submit_inquiry import InquiryRejected, submit
from inquiries.application.submit_lead import LeadRejected, SubmitInstitutionalLeadUseCase
from inquiries.infrastructure.rate_limit import client_address, too_many
from inquiries.infrastructure.tasks import dispatch_inquiry_notification


def _as_str(val) -> str:
    return val if isinstance(val, str) else ""


class ContactView(APIView):
    authentication_classes = [SessionAuthentication]
    permission_classes = [IsAuthenticated]

    def get_authenticate_header(self, request):
        return "Session"

    def post(self, request):
        if too_many(client_address(request)):
            return Response(
                {"detail": "Please wait before sending another inquiry."},
                status=429,
                headers={"Retry-After": "600"},
            )
        payload = request.data if isinstance(request.data, dict) else {}
        if _as_str(payload.get("companyWebsite")).strip():
            return Response({"status": "received"}, status=201)
        try:
            inquiry = submit(
                name=_as_str(payload.get("name")),
                email=_as_str(payload.get("email")),
                phone=_as_str(payload.get("phone")),
                branch_id=_as_str(payload.get("branchId")),
                service_interest=_as_str(payload.get("serviceInterest")),
                message=_as_str(payload.get("message")),
            )
        except InquiryRejected as exc:
            return Response({"fields": exc.fields}, status=400)
        inquiry_id = str(inquiry.id)
        transaction.on_commit(lambda: dispatch_inquiry_notification.delay(inquiry_id))
        return Response({"status": "received"}, status=201)


class LeadsView(APIView):
    """Dedicated institutional partnership leads endpoint: POST /api/v1/leads/ (CRIT-07)."""

    authentication_classes = [SessionAuthentication]
    permission_classes = [IsAuthenticated]

    def get_authenticate_header(self, request):
        return "Session"

    def post(self, request):
        ip = client_address(request)
        if too_many(ip):
            return Response(
                {"detail": "Please wait before sending another partnership inquiry."},
                status=429,
                headers={"Retry-After": "600"},
            )
        payload = request.data if isinstance(request.data, dict) else {}
        use_case = SubmitInstitutionalLeadUseCase()
        try:
            lead = use_case.execute(
                institution=_as_str(payload.get("institution")),
                role=_as_str(payload.get("role")),
                audience=_as_str(payload.get("audience")),
                intent=_as_str(payload.get("intent")),
                kind=_as_str(payload.get("kind")),
                locale=_as_str(payload.get("locale")),
                client_ip=ip,
            )
        except LeadRejected as exc:
            return Response(
                {
                    "code": "validation_error",
                    "message": "Invalid lead payload.",
                    "fields": exc.fields,
                },
                status=400,
            )
        return Response({"id": str(lead.id), "status": "received"}, status=201)
