import React, { useEffect, useState } from 'react';
import { Camera, FileText, Image as ImageIcon, Trash2, UploadCloud, Eye, CheckCircle2, X } from 'lucide-react';
import { apiRequest, fetchAuthenticatedBlobUrl } from '../lib/api';
import type { DocumentCategory, DocumentItem, Language } from '../lib/types';

interface DocumentUploaderProps {
  documents: DocumentItem[];
  language: Language;
  onChanged: () => void;
}

const CATEGORIES: { key: DocumentCategory; bn: string; en: string; accept: string; isImage: boolean }[] = [
  { key: 'profile_photo', bn: 'মূল প্রোফাইল ছবি', en: 'Profile Photograph', accept: 'image/jpeg,image/png,image/webp', isImage: true },
  { key: 'additional_photo', bn: 'অতিরিক্ত ছবি', en: 'Additional Photograph', accept: 'image/jpeg,image/png,image/webp', isImage: true },
  { key: 'biodata_pdf', bn: 'সম্পূর্ণ বায়োডাটা (PDF/ছবি)', en: 'Complete Biodata PDF', accept: 'application/pdf,image/jpeg,image/png', isImage: false },
  { key: 'cv', bn: 'সিভি (CV - PDF)', en: 'Curriculum Vitae (CV)', accept: 'application/pdf,image/jpeg,image/png', isImage: false },
  { key: 'certificate', bn: 'সার্টিফিকেট / সনদপত্র', en: 'Relevant Certificate', accept: 'application/pdf,image/jpeg,image/png', isImage: false },
];

export function DocumentUploader({ documents, language, onChanged }: DocumentUploaderProps) {
  const bn = language === 'bn';
  const [selectedCat, setSelectedCat] = useState<DocumentCategory>('profile_photo');
  const [uploading, setUploading] = useState(false);
  const [error, setError] = useState('');
  const [previewDoc, setPreviewDoc] = useState<{ item: DocumentItem; url: string } | null>(null);

  useEffect(() => {
    return () => {
      if (previewDoc?.url) URL.revokeObjectURL(previewDoc.url);
    };
  }, [previewDoc]);

  const activeCategory = CATEGORIES.find((c) => c.key === selectedCat)!;

  const handleUpload = async (file: File | null | undefined) => {
    if (!file) return;
    setError('');
    if (file.size > 5 * 1024 * 1024) {
      setError(bn ? 'ফাইলের আকার সর্বোচ্চ ৫ মেগাবাইট (5MB) হতে পারে।' : 'Maximum file size is 5 MB.');
      return;
    }
    setUploading(true);
    try {
      const formData = new FormData();
      formData.append('category', selectedCat);
      formData.append('file', file);
      await apiRequest('/api/documents/upload', {
        method: 'POST',
        body: formData,
      });
      onChanged();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Upload failed');
    } finally {
      setUploading(false);
    }
  };

  const handlePreview = async (item: DocumentItem) => {
    setError('');
    try {
      const blobUrl = await fetchAuthenticatedBlobUrl(`/api/documents/${item.id}/download`);
      setPreviewDoc({ item, url: blobUrl });
    } catch {
      setError(bn ? 'ফাইলটি দেখানো যায়নি।' : 'Could not preview document.');
    }
  };

  const handleDelete = async (item: DocumentItem) => {
    if (!window.confirm(bn ? 'এই ফাইলটি মুছে ফেলবেন?' : 'Delete this file?')) return;
    try {
      await apiRequest(`/api/documents/${item.id}`, { method: 'DELETE' });
      onChanged();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Delete failed');
    }
  };

  return (
    <div className="space-y-6">
      {/* Bangla & English Instructions */}
      <div className="rounded-xl bg-[#FDFBF8] border border-[#C4932E]/40 p-4 text-[15px] text-[#1F1517] space-y-1.5">
        <p className="font-bold text-[#9E1B32]">
          {bn ? 'ছবি ও সিভি আপলোডের সহজ নির্দেশনা:' : 'Simple Upload Instructions:'}
        </p>
        <ul className="list-disc pl-5 space-y-1 text-sm">
          <li>
            {bn
              ? '১. প্রথমে নিচ থেকে কী আপলোড করবেন (প্রোফাইল ছবি, সিভি বা বায়োডাটা PDF) তা নির্বাচন করুন।'
              : '1. Select the document type below (Profile Photo, Additional Photo, Biodata PDF, CV, or Certificate).'}
          </li>
          <li>
            {bn
              ? '২. মোবাইল ফোনের ক্যামেরা দিয়ে সরাসরি ছবি তুলতে “ক্যামেরা দিয়ে ছবি তুলুন” বাটনে চাপ দিন।'
              : '2. Tap "Take Photo with Camera" on mobile to capture a fresh photo directly.'}
          </li>
          <li>
            {bn
              ? '৩. ফোনের গ্যালারি বা ফাইল ম্যানেজার থেকে JPG, PNG, WEBP বা PDF ফাইল নির্বাচন করুন (সর্বোচ্চ ৫MB)।'
              : '3. Or choose JPG, PNG, WEBP, or PDF files from your device gallery/files (max 5MB).'}
          </li>
          <li>
            {bn
              ? '৪. আপনার সব ছবি ও সিভি সম্পূর্ণ গোপনীয় — শুধুমাত্র আপনি ও অনুমোদিত মালিক দেখতে পারবেন।'
              : '4. All files are stored privately and never exposed publicly.'}
          </li>
        </ul>
      </div>

      {error && (
        <div className="rounded-lg bg-[#9E1B32]/8 border border-[#9E1B32]/30 px-4 py-3 text-sm text-[#7C1427] font-medium">
          {error}
        </div>
      )}

      {/* Category tabs */}
      <div className="flex flex-wrap gap-2">
        {CATEGORIES.map((c) => (
          <button
            key={c.key}
            type="button"
            onClick={() => setSelectedCat(c.key)}
            className={`px-3.5 py-2 rounded-lg text-sm font-semibold border transition-colors whitespace-nowrap cursor-pointer ${
              selectedCat === c.key
                ? 'bg-[#9E1B32] text-white border-[#9E1B32]'
                : 'bg-white text-[#1F1517] border-[#C4932E]/40 hover:border-[#9E1B32]'
            }`}
          >
            {bn ? c.bn : c.en}
          </button>
        ))}
      </div>

      {/* Upload Dropzone & Mobile Camera Capture */}
      <div className="rounded-2xl border border-dashed border-[#C4932E] bg-white p-6 text-center space-y-4">
        <UploadCloud className="w-10 h-10 mx-auto text-[#C4932E]" />
        <div>
          <p className="font-bold text-[#9E1B32]">
            {bn ? activeCategory.bn : activeCategory.en}
          </p>
          <p className="text-xs text-[#5C4B4F] mt-1">
            {activeCategory.isImage ? 'JPG, PNG, WEBP · Max 5MB' : 'PDF, JPG, PNG · Max 5MB'}
          </p>
        </div>

        <div className="flex flex-wrap items-center justify-center gap-3">
          {activeCategory.isImage && (
            <label className="inline-flex items-center gap-2 px-5 py-2.5 rounded-lg bg-[#9E1B32] hover:bg-[#7C1427] text-white text-sm font-semibold cursor-pointer transition-colors">
              <Camera className="w-4 h-4" />
              {bn ? 'ক্যামেরা দিয়ে ছবি তুলুন' : 'Take Photo with Camera'}
              <input
                type="file"
                accept="image/*"
                capture="environment"
                className="hidden"
                disabled={uploading}
                onChange={(e) => {
                  handleUpload(e.target.files?.[0]);
                  e.target.value = '';
                }}
              />
            </label>
          )}
          <label className="inline-flex items-center gap-2 px-5 py-2.5 rounded-lg bg-[#FBF6E9] hover:bg-[#F5EBD0] border border-[#C4932E]/60 text-[#7C1427] text-sm font-semibold cursor-pointer transition-colors">
            {activeCategory.isImage ? <ImageIcon className="w-4 h-4" /> : <FileText className="w-4 h-4" />}
            {uploading
              ? (bn ? 'আপলোড হচ্ছে...' : 'Uploading...')
              : activeCategory.isImage
              ? (bn ? 'গ্যালারি থেকে ছবি নির্বাচন করুন' : 'Select from Gallery')
              : (bn ? 'PDF / ফাইল আপলোড করুন' : 'Upload PDF / File')}
            <input
              type="file"
              accept={activeCategory.accept}
              className="hidden"
              disabled={uploading}
              onChange={(e) => {
                handleUpload(e.target.files?.[0]);
                e.target.value = '';
              }}
            />
          </label>
        </div>
      </div>

      {/* Uploaded List */}
      <div className="space-y-3">
        <h4 className="text-sm font-bold text-[#9E1B32]">
          {bn ? `আপনার আপলোডকৃত ফাইলসমূহ (${documents.length})` : `Uploaded Private Files (${documents.length})`}
        </h4>
        {documents.length === 0 ? (
          <p className="text-sm text-[#5C4B4F] py-6 text-center rounded-xl bg-white border border-[#C4932E]/25">
            {bn ? 'এখনো কোনো ছবি বা সিভি আপলোড করা হয়নি।' : 'No photographs or documents uploaded yet.'}
          </p>
        ) : (
          <div className="divide-y divide-[#C4932E]/25 rounded-xl bg-white border border-[#C4932E]/30 overflow-hidden">
            {documents.map((doc) => {
              const meta = CATEGORIES.find((c) => c.key === doc.category);
              return (
                <div key={doc.id} className="flex flex-wrap items-center justify-between gap-3 px-4 py-3.5 hover:bg-[#FDFBF8]">
                  <div className="min-w-0">
                    <p className="text-sm font-semibold text-[#1F1517] truncate">{doc.originalName}</p>
                    <p className="text-xs text-[#5C4B4F] mt-0.5 tabular-nums">
                      {bn ? meta?.bn : meta?.en} · {(doc.sizeBytes / 1024).toFixed(0)} KB ·{' '}
                      {doc.verified ? (
                        <span className="text-[#166534] font-semibold inline-flex items-center gap-1">
                          <CheckCircle2 className="w-3.5 h-3.5" /> {bn ? 'যাচাইকৃত' : 'Verified'}
                        </span>
                      ) : (
                        <span>{bn ? 'যাচাইয়ের অপেক্ষায়' : 'Pending Verification'}</span>
                      )}
                    </p>
                  </div>
                  <div className="flex items-center gap-2 shrink-0">
                    <button
                      type="button"
                      onClick={() => handlePreview(doc)}
                      className="inline-flex items-center gap-1 px-3 py-1.5 rounded-md border border-[#C4932E]/50 text-[#7C1427] text-xs font-semibold hover:bg-[#FBF6E9] cursor-pointer"
                    >
                      <Eye className="w-3.5 h-3.5" />
                      {bn ? 'দেখুন' : 'Preview'}
                    </button>
                    <button
                      type="button"
                      onClick={() => handleDelete(doc)}
                      className="inline-flex items-center gap-1 px-3 py-1.5 rounded-md border border-[#9E1B32]/35 text-[#9E1B32] text-xs font-semibold hover:bg-[#9E1B32]/10 cursor-pointer"
                    >
                      <Trash2 className="w-3.5 h-3.5" />
                      {bn ? 'মুছুন' : 'Delete'}
                    </button>
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </div>

      {/* Secure Preview Modal */}
      {previewDoc && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-[#3A0A14]/70 p-4">
          <div className="relative w-full max-w-2xl bg-white rounded-2xl overflow-hidden shadow-2xl">
            <div className="flex items-center justify-between px-5 py-3.5 bg-[#9E1B32] text-white">
              <p className="text-sm font-semibold truncate pr-4">{previewDoc.item.originalName}</p>
              <button
                type="button"
                onClick={() => setPreviewDoc(null)}
                className="p-1.5 rounded-full hover:bg-white/15 cursor-pointer"
              >
                <X className="w-5 h-5" />
              </button>
            </div>
            <div className="p-4 max-h-[75vh] overflow-auto flex items-center justify-center bg-[#F8F2EE]">
              {previewDoc.item.mimeType.startsWith('image/') ? (
                <img
                  src={previewDoc.url}
                  alt={previewDoc.item.originalName}
                  className="max-h-[68vh] w-auto rounded-lg object-contain"
                />
              ) : (
                <iframe
                  src={previewDoc.url}
                  title={previewDoc.item.originalName}
                  className="w-full h-[68vh] rounded-lg bg-white"
                />
              )}
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
