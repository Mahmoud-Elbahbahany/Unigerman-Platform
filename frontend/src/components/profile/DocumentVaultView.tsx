import React, { useRef, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import {
  AlertCircle,
  Download,
  Eye,
  FileCheck2,
  FileText,
  Lock,
  Trash2,
  UploadCloud,
  X,
} from 'lucide-react';
import { documentApi } from '../../services/documentApi';
import { DocumentCategory, StudentDocument } from '../../types/auth';
import { useAuth } from '../../context/AuthContext';

function formatBytes(bytes: number): string {
  if (bytes === 0) return '0 B';
  const k = 1024;
  const sizes = ['B', 'KB', 'MB'];
  const i = Math.floor(Math.log(bytes) / Math.log(k));
  return `${parseFloat((bytes / Math.pow(k, i)).toFixed(1))} ${sizes[i]}`;
}

export const DocumentVaultView: React.FC = () => {
  const { t } = useTranslation();
  const { user } = useAuth();
  const queryClient = useQueryClient();
  const fileInputRef = useRef<HTMLInputElement>(null);

  const [selectedFile, setSelectedFile] = useState<File | null>(null);
  const [category, setCategory] = useState<DocumentCategory>('passport');
  const [uploadError, setUploadError] = useState<string | null>(null);
  const [previewDoc, setPreviewDoc] = useState<StudentDocument | null>(null);
  const [deleteDocId, setDeleteDocId] = useState<string | null>(null);

  const { data: documents = [], isLoading } = useQuery<StudentDocument[]>({
    queryKey: ['documents'],
    queryFn: documentApi.listDocuments,
  });

  const uploadMutation = useMutation({
    mutationFn: async ({ file, cat }: { file: File; cat: DocumentCategory }) => {
      return await documentApi.uploadDocument(file, cat);
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['documents'] });
      setSelectedFile(null);
      setUploadError(null);
      if (fileInputRef.current) fileInputRef.current.value = '';
    },
    onError: (err: any) => {
      setUploadError(err.message || t('common.error'));
    },
  });

  const deleteMutation = useMutation({
    mutationFn: async (id: string) => {
      await documentApi.deleteDocument(id);
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['documents'] });
      setDeleteDocId(null);
    },
  });

  const handleFileDrop = (e: React.DragEvent) => {
    e.preventDefault();
    setUploadError(null);
    if (e.dataTransfer.files && e.dataTransfer.files[0]) {
      handleSelectedFile(e.dataTransfer.files[0]);
    }
  };

  const handleFileChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    setUploadError(null);
    if (e.target.files && e.target.files[0]) {
      handleSelectedFile(e.target.files[0]);
    }
  };

  const handleSelectedFile = (file: File) => {
    // 5 MB limit check
    if (file.size > 5 * 1024 * 1024) {
      setUploadError('File size exceeds the 5 MB limit.');
      return;
    }
    const permittedTypes = ['image/jpeg', 'image/png', 'application/pdf'];
    if (!permittedTypes.includes(file.type)) {
      setUploadError('Only PDF, JPEG, and PNG files are accepted.');
      return;
    }
    setSelectedFile(file);
  };

  const handleUploadSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!selectedFile) return;
    uploadMutation.mutate({ file: selectedFile, cat: category });
  };

  const isVerified = user?.isEmailVerified ?? false;
  const quotaUsed = documents.length;
  const isQuotaFull = quotaUsed >= 10;

  return (
    <div className="space-y-8">
      {/* Vault Header & Quota Gauge */}
      <div className="bg-white rounded-2xl p-6 border border-gray-100 shadow-sm flex flex-col md:flex-row md:items-center justify-between gap-4">
        <div>
          <h2 className="text-xl font-bold text-gray-900">{t('vault.title')}</h2>
          <p className="text-xs text-gray-500 mt-1">{t('vault.subtitle')}</p>
        </div>
        <div className="flex items-center gap-3 bg-gray-50 px-4 py-2.5 rounded-xl border border-gray-200">
          <div className="flex flex-col">
            <span className="text-xs text-gray-500 font-medium">Storage Quota</span>
            <span className="text-sm font-bold text-gray-900">
              {quotaUsed} / 10 Documents
            </span>
          </div>
          <div className="w-20 bg-gray-200 h-2 rounded-full overflow-hidden">
            <div
              className={`h-full transition-all ${
                isQuotaFull ? 'bg-red-500' : quotaUsed >= 8 ? 'bg-amber-500' : 'bg-primary-600'
              }`}
              style={{ width: `${(quotaUsed / 10) * 100}%` }}
            />
          </div>
        </div>
      </div>

      {/* Upload Dropzone */}
      {!isVerified ? (
        <div className="bg-amber-50 border border-amber-200 rounded-2xl p-6 flex items-start gap-3 text-amber-900">
          <Lock className="w-5 h-5 text-amber-600 shrink-0 mt-0.5" />
          <div>
            <h3 className="font-semibold text-sm">Email verification required</h3>
            <p className="text-xs text-amber-800 mt-1">
              Please verify your email address via the link sent to your inbox to upload documents to the vault.
            </p>
          </div>
        </div>
      ) : isQuotaFull ? (
        <div className="bg-gray-50 border border-gray-200 rounded-2xl p-6 text-center text-gray-600">
          <p className="text-sm font-medium">You have reached the 10-document vault quota.</p>
          <p className="text-xs text-gray-500 mt-1">Please delete older files to upload new verification documents.</p>
        </div>
      ) : (
        <form onSubmit={handleUploadSubmit} className="bg-white rounded-2xl p-6 border border-gray-100 shadow-sm space-y-4">
          <h3 className="text-sm font-bold text-gray-900">{t('vault.uploadTitle')}</h3>

          {uploadError && (
            <div className="p-3 bg-red-50 border border-red-200 rounded-xl flex items-start gap-2.5 text-xs text-red-700">
              <AlertCircle className="w-4 h-4 text-red-600 shrink-0" />
              <span>{uploadError}</span>
            </div>
          )}

          <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
            <div className="md:col-span-1">
              <label className="block text-xs font-semibold text-gray-700 uppercase tracking-wider mb-1.5">
                {t('vault.category')}
              </label>
              <select
                value={category}
                onChange={(e) => setCategory(e.target.value as DocumentCategory)}
                className="w-full px-3 py-2.5 bg-gray-50 border border-gray-300 rounded-xl text-sm focus:outline-none focus:ring-2 focus:ring-primary-500 min-h-[44px]"
              >
                <option value="passport">{t('vault.category_passport')}</option>
                <option value="high_school_transcript">{t('vault.category_high_school_transcript')}</option>
                <option value="language_certificate">{t('vault.category_language_certificate')}</option>
                <option value="university_admission">{t('vault.category_university_admission')}</option>
                <option value="other">{t('vault.category_other')}</option>
              </select>
            </div>

            <div className="md:col-span-2">
              <label className="block text-xs font-semibold text-gray-700 uppercase tracking-wider mb-1.5">
                Document File (Max 5 MB)
              </label>
              <div
                onDragOver={(e) => e.preventDefault()}
                onDrop={handleFileDrop}
                onClick={() => fileInputRef.current?.click()}
                className="border-2 border-dashed border-gray-300 hover:border-primary-500 rounded-xl p-4 text-center cursor-pointer bg-gray-50/50 hover:bg-primary-50/20 transition-all flex flex-col items-center justify-center min-h-[100px]"
              >
                <UploadCloud className="w-6 h-6 text-gray-400 mb-1" />
                {selectedFile ? (
                  <span className="text-xs font-semibold text-primary-700">
                    {selectedFile.name} ({formatBytes(selectedFile.size)})
                  </span>
                ) : (
                  <>
                    <p className="text-xs font-medium text-gray-700">{t('vault.dropzoneText')}</p>
                    <p className="text-[11px] text-gray-400 mt-0.5">{t('vault.fileSizeLimit')}</p>
                  </>
                )}
                <input
                  ref={fileInputRef}
                  type="file"
                  accept=".pdf,image/jpeg,image/png"
                  onChange={handleFileChange}
                  className="hidden"
                />
              </div>
            </div>
          </div>

          <div className="flex justify-end pt-2">
            <button
              type="submit"
              disabled={!selectedFile || uploadMutation.isPending}
              className="py-2.5 px-5 bg-primary-600 hover:bg-primary-700 text-white font-medium rounded-xl text-sm transition-colors shadow-sm disabled:opacity-50 disabled:cursor-not-allowed min-h-[44px] flex items-center gap-2"
            >
              {uploadMutation.isPending ? t('common.loading') : t('vault.uploadButton')}
            </button>
          </div>
        </form>
      )}

      {/* Documents List */}
      <div className="bg-white rounded-2xl border border-gray-100 shadow-sm overflow-hidden">
        {isLoading ? (
          <div className="p-8 text-center text-sm text-gray-500">{t('common.loading')}</div>
        ) : documents.length === 0 ? (
          <div className="p-12 text-center space-y-2">
            <FileText className="w-10 h-10 text-gray-300 mx-auto" />
            <h3 className="font-bold text-gray-700 text-sm">{t('vault.emptyVaultTitle')}</h3>
            <p className="text-xs text-gray-400 max-w-sm mx-auto">{t('vault.emptyVaultDesc')}</p>
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-start text-xs sm:text-sm">
              <thead className="bg-gray-50 border-b border-gray-200 text-gray-500 font-semibold uppercase tracking-wider text-[11px]">
                <tr>
                  <th className="px-6 py-3.5 text-start">{t('vault.filename')}</th>
                  <th className="px-6 py-3.5 text-start">{t('vault.category')}</th>
                  <th className="px-6 py-3.5 text-start">{t('vault.size')}</th>
                  <th className="px-6 py-3.5 text-start">{t('vault.uploadedAt')}</th>
                  <th className="px-6 py-3.5 text-end">{t('vault.actions')}</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-gray-100">
                {documents.map((doc) => (
                  <tr key={doc.id} className="hover:bg-gray-50/50 transition-colors">
                    <td className="px-6 py-4 font-medium text-gray-900 flex items-center gap-2">
                      <FileCheck2 className="w-4 h-4 text-primary-600 shrink-0" />
                      <span className="truncate max-w-xs">{doc.filename}</span>
                    </td>
                    <td className="px-6 py-4">
                      <span className="inline-flex items-center px-2.5 py-0.5 rounded-full text-xs font-medium bg-primary-50 text-primary-700">
                        {t(`vault.category_${doc.category}`)}
                      </span>
                    </td>
                    <td className="px-6 py-4 text-gray-500">{formatBytes(doc.fileSizeBytes)}</td>
                    <td className="px-6 py-4 text-gray-500">
                      {new Date(doc.uploadedAt).toLocaleDateString()}
                    </td>
                    <td className="px-6 py-4 text-end">
                      <div className="inline-flex items-center gap-1">
                        <button
                          onClick={() => setPreviewDoc(doc)}
                          className="p-2 text-gray-500 hover:text-primary-600 rounded-lg hover:bg-gray-100 transition-colors min-h-[36px] min-w-[36px]"
                          title={t('vault.preview')}
                          aria-label={t('vault.preview')}
                        >
                          <Eye className="w-4 h-4" />
                        </button>
                        <a
                          href={documentApi.getDocumentDownloadUrl(doc.id)}
                          download={doc.filename}
                          className="p-2 text-gray-500 hover:text-primary-600 rounded-lg hover:bg-gray-100 transition-colors min-h-[36px] min-w-[36px] inline-flex items-center justify-center"
                          title={t('vault.download')}
                          aria-label={t('vault.download')}
                        >
                          <Download className="w-4 h-4" />
                        </a>
                        <button
                          onClick={() => setDeleteDocId(doc.id)}
                          className="p-2 text-gray-500 hover:text-red-600 rounded-lg hover:bg-red-50 transition-colors min-h-[36px] min-w-[36px]"
                          title={t('vault.delete')}
                          aria-label={t('vault.delete')}
                        >
                          <Trash2 className="w-4 h-4" />
                        </button>
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>

      {/* Inline Preview Modal */}
      {previewDoc && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/60 backdrop-blur-sm"
          role="dialog"
          aria-modal="true"
        >
          <div className="bg-white rounded-2xl shadow-2xl max-w-4xl w-full h-[85vh] flex flex-col overflow-hidden">
            <div className="px-6 py-4 border-b border-gray-100 flex items-center justify-between bg-gray-50">
              <span className="font-bold text-sm text-gray-900 truncate max-w-md">
                {previewDoc.filename}
              </span>
              <button
                onClick={() => setPreviewDoc(null)}
                className="p-1.5 rounded-lg text-gray-400 hover:text-gray-600 min-h-[36px] min-w-[36px] flex items-center justify-center"
                aria-label="Close"
              >
                <X className="w-5 h-5" />
              </button>
            </div>
            <div className="flex-1 bg-gray-100 p-2 flex items-center justify-center overflow-auto">
              {previewDoc.mimeType === 'application/pdf' ? (
                <iframe
                  src={documentApi.getDocumentPreviewUrl(previewDoc.id)}
                  title={previewDoc.filename}
                  sandbox=""
                  className="w-full h-full rounded-xl border border-gray-200"
                />
              ) : (
                <img
                  src={documentApi.getDocumentPreviewUrl(previewDoc.id)}
                  alt={previewDoc.filename}
                  className="max-w-full max-h-full object-contain rounded-xl shadow-sm"
                />
              )}
            </div>
          </div>
        </div>
      )}

      {/* Delete Confirmation Dialog */}
      {deleteDocId && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/50 backdrop-blur-sm"
          role="dialog"
          aria-modal="true"
        >
          <div className="bg-white rounded-2xl shadow-xl max-w-sm w-full p-6 text-center space-y-4">
            <div className="w-12 h-12 rounded-full bg-red-100 text-red-600 flex items-center justify-center mx-auto">
              <Trash2 className="w-6 h-6" />
            </div>
            <h3 className="font-bold text-gray-900 text-base">{t('vault.delete')}</h3>
            <p className="text-xs text-gray-500">{t('vault.confirmDelete')}</p>
            <div className="flex items-center gap-2 pt-2">
              <button
                type="button"
                onClick={() => setDeleteDocId(null)}
                className="flex-1 py-2.5 px-4 bg-gray-100 hover:bg-gray-200 text-gray-700 font-medium rounded-xl text-xs min-h-[44px]"
              >
                {t('common.cancel')}
              </button>
              <button
                type="button"
                onClick={() => deleteMutation.mutate(deleteDocId)}
                disabled={deleteMutation.isPending}
                className="flex-1 py-2.5 px-4 bg-red-600 hover:bg-red-700 text-white font-medium rounded-xl text-xs min-h-[44px]"
              >
                {deleteMutation.isPending ? t('common.loading') : t('vault.delete')}
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
