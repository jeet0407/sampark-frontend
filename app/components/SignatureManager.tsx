'use client';

import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import {  apiFetch, API_BASE_URL } from '@/lib/api';
import { useState } from 'react';
import { validateImageFile } from '@/lib/sanitize';

type SignatureResponse = {
  signatureUrl: string;
  hasSignature: boolean;
};

const MAX_WIDTH = 600;
const MAX_HEIGHT = 200;

interface SignatureManagerProps {
  endpoint: string; // e.g., '/faculty/signature'
  queryKey: string[]; // e.g., ['faculty-signature']
  invalidateOnSuccess?: string[][]; // additional query keys to invalidate on upload success
}

export default function SignatureManager({ endpoint, queryKey, invalidateOnSuccess }: SignatureManagerProps) {
  const queryClient = useQueryClient();
  const [selectedFile, setSelectedFile] = useState<File | null>(null);
  const [preview, setPreview] = useState<string | null>(null);
  const [uploadError, setUploadError] = useState<string | null>(null);

  const { data: signatureData, isLoading: signatureLoading } = useQuery<SignatureResponse>({
    queryKey,
    queryFn: () => apiFetch<SignatureResponse>(endpoint),
    retry: false,
  });

  const uploadMutation = useMutation({
    mutationFn: async (file: File) => {
      const formData = new FormData();
      formData.append('signature', file);

      const res = await fetch(`${API_BASE_URL}${endpoint}`, {
        method: 'PATCH',
        credentials: 'include',
        body: formData,
      });

      if (!res.ok) {
        const error = await res.json().catch(() => ({}));
        throw new Error(error.message || 'Upload failed');
      }

      return res.json();
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey });
      // Invalidate additional queries (e.g., profile queries so dashboard updates)
      if (invalidateOnSuccess) {
        invalidateOnSuccess.forEach((key) => {
          queryClient.invalidateQueries({ queryKey: key });
        });
      }
      setSelectedFile(null);
      setPreview(null);
      setUploadError(null);
    },
    onError: (error: Error) => {
      setUploadError(error.message);
    },
  });

  const resizeImage = (img: HTMLImageElement, maxWidth: number, maxHeight: number): Promise<File> => {
    return new Promise((resolve) => {
      const canvas = document.createElement('canvas');
      const ctx = canvas.getContext('2d')!;

      // Calculate new dimensions while maintaining aspect ratio
      let width = img.width;
      let height = img.height;

      if (width > maxWidth || height > maxHeight) {
        const aspectRatio = width / height;
        
        if (width > height) {
          width = maxWidth;
          height = maxWidth / aspectRatio;
        } else {
          height = maxHeight;
          width = maxHeight * aspectRatio;
        }

        // Ensure we don't exceed either dimension
        if (width > maxWidth) {
          width = maxWidth;
          height = maxWidth / aspectRatio;
        }
        if (height > maxHeight) {
          height = maxHeight;
          width = maxHeight * aspectRatio;
        }
      }

      canvas.width = width;
      canvas.height = height;

      // Draw image on canvas
      ctx.drawImage(img, 0, 0, width, height);

      // Convert canvas to blob and then to File
      canvas.toBlob((blob) => {
        if (blob) {
          const resizedFile = new File([blob], 'signature.png', { type: 'image/png' });
          resolve(resizedFile);
        }
      }, 'image/png', 0.95);
    });
  };

  const handleFileChange = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;

    // Validate image file (MIME type, extension, and magic bytes)
    const validation = await validateImageFile(file);
    if (!validation.valid) {
      setUploadError(validation.error || 'Invalid image file');
      e.target.value = ''; // Reset file input
      return;
    }

    if (file.size > 5 * 1024 * 1024) { // Allow larger initial files since we'll resize
      setUploadError('File size must be less than 5MB');
      return;
    }

    const img = document.createElement('img');
    const reader = new FileReader();
    
    reader.onload = async (event) => {
      img.src = event.target?.result as string;
      img.onload = async () => {
        let processedFile = file;
        
        // Resize if image is too large
        if (img.width > MAX_WIDTH || img.height > MAX_HEIGHT) {
          processedFile = await resizeImage(img, MAX_WIDTH, MAX_HEIGHT);
        }

        // Check file size after resizing
        if (processedFile.size > 1 * 1024 * 1024) {
          setUploadError('Processed file size is too large. Please try a simpler image.');
          return;
        }

        setUploadError(null);
        setSelectedFile(processedFile);
        
        // Create preview from processed file
        const previewReader = new FileReader();
        previewReader.onload = (e) => {
          setPreview(e.target?.result as string);
        };
        previewReader.readAsDataURL(processedFile);
      };
    };

    reader.readAsDataURL(file);
  };

  const handleUpload = () => {
    if (!selectedFile) return;
    uploadMutation.mutate(selectedFile);
  };

  return (
    <div className="bg-white rounded-xl shadow-sm border p-6">
      <div className="flex items-center justify-between mb-6">
        <div>
          <h2 className="text-lg font-semibold text-gray-900">
            Digital Signature
          </h2>
          <p className="text-sm text-gray-500 mt-1">
            {signatureData?.hasSignature
              ? 'Update your signature or upload a new one'
              : 'Upload your signature for document approval'}
          </p>
        </div>
        {signatureData?.hasSignature && (
          <div className="flex items-center gap-2">
            <div className="h-3 w-3 bg-green-500 rounded-full"></div>
            <span className="text-sm font-medium text-green-700">Active</span>
          </div>
        )}
      </div>

      {/* Current Signature Display */}
      {signatureData?.hasSignature && !preview && (
        <div className="mb-6">
          <p className="text-sm font-medium text-gray-700 mb-3">Current Signature:</p>
          <div className="border-2 border-gray-200 rounded-lg p-6 bg-linear-to-br from-gray-50 to-white">
            {signatureLoading ? (
              <div className="h-32 flex items-center justify-center">
                <div className="animate-spin h-8 w-8 border-4 border-blue-500 border-t-transparent rounded-full"></div>
              </div>
            ) : signatureData?.signatureUrl ? (
              <div className="flex items-center justify-center">
                {/* eslint-disable-next-line @next/next/no-img-element */}
                <img
                  src={signatureData.signatureUrl}
                  alt="Current signature"
                  className="max-h-40 border border-gray-300 rounded bg-white p-2"
                />
              </div>
            ) : null}
          </div>
        </div>
      )}

      {/* Preview New Signature */}
      {preview && (
        <div className="mb-6">
          <p className="text-sm font-medium text-gray-700 mb-3">
            {signatureData?.hasSignature ? 'New Signature Preview:' : 'Preview:'}
          </p>
          <div className="border-2 border-blue-500 rounded-lg p-6 bg-linear-to-br from-blue-50 to-white">
            <div className="flex items-center justify-center">
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img
                src={preview}
                alt="Signature preview"
                className="max-h-40 border border-gray-300 rounded bg-white p-2"
              />
            </div>
          </div>
        </div>
      )}

      <div className="space-y-4">
        <div>
          <label className="block text-sm font-medium text-gray-700 mb-2">
            {signatureData?.hasSignature ? 'Update Signature' : 'Upload Signature'}
          </label>
          <input
            type="file"
            accept="image/png,image/jpeg,image/jpg,image/webp"
            onChange={handleFileChange}
            className="block w-full text-sm text-gray-500
              file:mr-4 file:py-2 file:px-4
              file:rounded-lg file:border-0
              file:text-sm file:font-semibold
              file:bg-blue-50 file:text-blue-700
              hover:file:bg-blue-100
              cursor-pointer"
          />
          <p className="text-xs text-gray-500 mt-2">
            PNG, JPG, JPEG, or WEBP • Images will be auto-resized to {MAX_WIDTH}x{MAX_HEIGHT}px • Max 5MB
          </p>
        </div>

        {uploadError && (
          <div className="flex items-start gap-2 text-sm text-red-600 bg-red-50 border border-red-200 rounded-lg p-3">
            <svg className="w-5 h-5 shrink-0 mt-0.5" fill="currentColor" viewBox="0 0 20 20">
              <path fillRule="evenodd" d="M10 18a8 8 0 100-16 8 8 0 000 16zM8.707 7.293a1 1 0 00-1.414 1.414L8.586 10l-1.293 1.293a1 1 0 101.414 1.414L10 11.414l1.293 1.293a1 1 0 001.414-1.414L11.414 10l1.293-1.293a1 1 0 00-1.414-1.414L10 8.586 8.707 7.293z" clipRule="evenodd" />
            </svg>
            <span>{uploadError}</span>
          </div>
        )}

        {uploadMutation.isSuccess && (
          <div className="flex items-start gap-2 text-sm text-green-600 bg-green-50 border border-green-200 rounded-lg p-3">
            <svg className="w-5 h-5 shrink-0 mt-0.5" fill="currentColor" viewBox="0 0 20 20">
              <path fillRule="evenodd" d="M10 18a8 8 0 100-16 8 8 0 000 16zm3.707-9.293a1 1 0 00-1.414-1.414L9 10.586 7.707 9.293a1 1 0 00-1.414 1.414l2 2a1 1 0 001.414 0l4-4z" clipRule="evenodd" />
            </svg>
            <span>Signature {signatureData?.hasSignature ? 'updated' : 'uploaded'} successfully!</span>
          </div>
        )}

        {selectedFile && (
          <div className="flex gap-3 pt-2">
            <button
              onClick={handleUpload}
              disabled={uploadMutation.isPending}
              className="flex-1 px-4 py-2.5 bg-blue-600 text-white text-sm font-medium rounded-lg hover:bg-blue-700 disabled:opacity-50 disabled:cursor-not-allowed transition-colors"
            >
              {uploadMutation.isPending ? (
                <span className="flex items-center justify-center gap-2">
                  <div className="animate-spin h-4 w-4 border-2 border-white border-t-transparent rounded-full"></div>
                  Uploading...
                </span>
              ) : (
                signatureData?.hasSignature ? 'Update Signature' : 'Upload Signature'
              )}
            </button>
            <button
onClick={() => {
                setSelectedFile(null);
                setPreview(null);
                setUploadError(null);
              }}
              disabled={uploadMutation.isPending}
              className="px-4 py-2.5 bg-gray-100 text-gray-700 text-sm font-medium rounded-lg hover:bg-gray-200 disabled:opacity-50 transition-colors"
            >
              Cancel
            </button>
          </div>
        )}
      </div>
    </div>
  );
}
