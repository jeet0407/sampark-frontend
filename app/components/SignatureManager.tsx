'use client';

import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { apiFetch, API_BASE_URL } from '@/lib/api';
import { useEffect, useRef, useState } from 'react';
import { validateImageFile } from '@/lib/sanitize';

type SignatureResponse = {
  signatureUrl: string;
  hasSignature: boolean;
};

const MAX_WIDTH = 600;
const MAX_HEIGHT = 200;
const MAX_CLIENT_FILE_SIZE = 5 * 1024 * 1024;
const MAX_PROCESSED_FILE_SIZE = 1 * 1024 * 1024;
const DRAWING_PADDING = 12;
const CANVAS_WIDTH = 600;
const CANVAS_HEIGHT = 200;
const STROKE_WIDTH = 3;

interface SignatureManagerProps {
  endpoint: string;
  queryKey: string[];
  invalidateOnSuccess?: string[][];
  useModalForExistingSignature?: boolean;
}

type SignatureInputMode = 'upload' | 'draw';
type Point = { x: number; y: number };
type Bounds = { minX: number; minY: number; maxX: number; maxY: number };

function readFileAsDataUrl(file: Blob): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => resolve(reader.result as string);
    reader.onerror = () => reject(new Error('Failed to read file preview'));
    reader.readAsDataURL(file);
  });
}

function loadImage(src: string): Promise<HTMLImageElement> {
  return new Promise((resolve, reject) => {
    const img = document.createElement('img');
    img.onload = () => resolve(img);
    img.onerror = () => reject(new Error('Failed to load image'));
    img.src = src;
  });
}

function canvasToPngFile(
  canvas: HTMLCanvasElement,
  filename: string,
): Promise<File> {
  return new Promise((resolve, reject) => {
    canvas.toBlob((blob) => {
      if (!blob) {
        reject(new Error('Failed to create PNG file'));
        return;
      }

      resolve(new File([blob], filename, { type: 'image/png' }));
    }, 'image/png');
  });
}

export default function SignatureManager({
  endpoint,
  queryKey,
  invalidateOnSuccess,
  useModalForExistingSignature = false,
}: SignatureManagerProps) {
  const queryClient = useQueryClient();
  const fileInputRef = useRef<HTMLInputElement | null>(null);
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const drawingRef = useRef(false);
  const lastPointRef = useRef<Point | null>(null);
  const boundsRef = useRef<Bounds | null>(null);

  const [inputMode, setInputMode] = useState<SignatureInputMode>('upload');
  const [selectedFile, setSelectedFile] = useState<File | null>(null);
  const [preview, setPreview] = useState<string | null>(null);
  const [uploadError, setUploadError] = useState<string | null>(null);
  const [hasDrawing, setHasDrawing] = useState(false);
  const [isEditorOpen, setIsEditorOpen] = useState(false);

  const { data: signatureData, isLoading: signatureLoading } =
    useQuery<SignatureResponse>({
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
      if (invalidateOnSuccess) {
        invalidateOnSuccess.forEach((key) => {
          queryClient.invalidateQueries({ queryKey: key });
        });
      }

      setSelectedFile(null);
      setPreview(null);
      setUploadError(null);
      if (fileInputRef.current) {
        fileInputRef.current.value = '';
      }
      clearDrawingPad();
      if (useModalForExistingSignature) {
        setIsEditorOpen(false);
      }
    },
    onError: (error: Error) => {
      setUploadError(error.message);
    },
  });

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;

    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    ctx.clearRect(0, 0, canvas.width, canvas.height);
    ctx.lineCap = 'round';
    ctx.lineJoin = 'round';
    ctx.strokeStyle = '#111827';
    ctx.lineWidth = STROKE_WIDTH;
  }, []);

  const resetSelection = () => {
    setSelectedFile(null);
    setPreview(null);
    setUploadError(null);
    uploadMutation.reset();
  };

  const clearDrawingPad = () => {
    const canvas = canvasRef.current;
    const ctx = canvas?.getContext('2d');

    if (canvas && ctx) {
      ctx.clearRect(0, 0, canvas.width, canvas.height);
      ctx.lineCap = 'round';
      ctx.lineJoin = 'round';
      ctx.strokeStyle = '#111827';
      ctx.lineWidth = STROKE_WIDTH;
    }

    drawingRef.current = false;
    lastPointRef.current = null;
    boundsRef.current = null;
    setHasDrawing(false);
  };

  const setPreparedFile = async (file: File) => {
    const previewUrl = await readFileAsDataUrl(file);
    setSelectedFile(file);
    setPreview(previewUrl);
    setUploadError(null);
    uploadMutation.reset();
  };

  const resizeRasterImage = async (
    img: HTMLImageElement,
    maxWidth: number,
    maxHeight: number,
  ): Promise<File> => {
    const canvas = document.createElement('canvas');
    const ctx = canvas.getContext('2d');

    if (!ctx) {
      throw new Error('Canvas is not available');
    }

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

      if (width > maxWidth) {
        width = maxWidth;
        height = maxWidth / aspectRatio;
      }

      if (height > maxHeight) {
        height = maxHeight;
        width = maxHeight * aspectRatio;
      }
    }

    canvas.width = Math.max(1, Math.round(width));
    canvas.height = Math.max(1, Math.round(height));
    ctx.clearRect(0, 0, canvas.width, canvas.height);
    ctx.drawImage(img, 0, 0, canvas.width, canvas.height);

    return canvasToPngFile(canvas, 'signature.png');
  };

  const prepareUploadFile = async (file: File): Promise<File> => {
    const validation = await validateImageFile(file);
    if (!validation.valid) {
      throw new Error(validation.error || 'Invalid image file');
    }

    if (file.size > MAX_CLIENT_FILE_SIZE) {
      throw new Error('File size must be less than 5MB');
    }

    if (file.type === 'image/svg+xml') {
      return file;
    }

    const sourceUrl = await readFileAsDataUrl(file);
    const img = await loadImage(sourceUrl);

    let processedFile = file;
    if (img.width > MAX_WIDTH || img.height > MAX_HEIGHT) {
      processedFile = await resizeRasterImage(img, MAX_WIDTH, MAX_HEIGHT);
    }

    if (processedFile.size > MAX_PROCESSED_FILE_SIZE) {
      throw new Error(
        'Processed file size is too large. Please try a simpler image.',
      );
    }

    return processedFile;
  };

  const updateBounds = (point: Point) => {
    const nextBounds = boundsRef.current
      ? {
          minX: Math.min(boundsRef.current.minX, point.x),
          minY: Math.min(boundsRef.current.minY, point.y),
          maxX: Math.max(boundsRef.current.maxX, point.x),
          maxY: Math.max(boundsRef.current.maxY, point.y),
        }
      : {
          minX: point.x,
          minY: point.y,
          maxX: point.x,
          maxY: point.y,
        };

    boundsRef.current = nextBounds;
  };

  const getCanvasPoint = (
    event: React.PointerEvent<HTMLCanvasElement>,
  ): Point => {
    const canvas = canvasRef.current!;
    const rect = canvas.getBoundingClientRect();
    const scaleX = canvas.width / rect.width;
    const scaleY = canvas.height / rect.height;

    return {
      x: (event.clientX - rect.left) * scaleX,
      y: (event.clientY - rect.top) * scaleY,
    };
  };

  const stopDrawing = () => {
    drawingRef.current = false;
    lastPointRef.current = null;
  };

  const handlePointerDown = (event: React.PointerEvent<HTMLCanvasElement>) => {
    const canvas = canvasRef.current;
    const ctx = canvas?.getContext('2d');
    if (!canvas || !ctx) return;

    resetSelection();

    const point = getCanvasPoint(event);
    drawingRef.current = true;
    lastPointRef.current = point;
    updateBounds(point);
    setHasDrawing(true);
    setUploadError(null);

    canvas.setPointerCapture(event.pointerId);
    ctx.beginPath();
    ctx.moveTo(point.x, point.y);
  };

  const handlePointerMove = (event: React.PointerEvent<HTMLCanvasElement>) => {
    if (!drawingRef.current) return;

    const canvas = canvasRef.current;
    const ctx = canvas?.getContext('2d');
    const lastPoint = lastPointRef.current;
    if (!canvas || !ctx || !lastPoint) return;

    const point = getCanvasPoint(event);
    ctx.beginPath();
    ctx.moveTo(lastPoint.x, lastPoint.y);
    ctx.lineTo(point.x, point.y);
    ctx.stroke();

    lastPointRef.current = point;
    updateBounds(point);
  };

  const exportDrawingAsFile = async (): Promise<File> => {
    const canvas = canvasRef.current;
    const bounds = boundsRef.current;

    if (!canvas || !bounds) {
      throw new Error('Please draw your signature first');
    }

    const paddedMinX = Math.max(
      0,
      Math.floor(bounds.minX - DRAWING_PADDING - STROKE_WIDTH),
    );
    const paddedMinY = Math.max(
      0,
      Math.floor(bounds.minY - DRAWING_PADDING - STROKE_WIDTH),
    );
    const paddedMaxX = Math.min(
      canvas.width,
      Math.ceil(bounds.maxX + DRAWING_PADDING + STROKE_WIDTH),
    );
    const paddedMaxY = Math.min(
      canvas.height,
      Math.ceil(bounds.maxY + DRAWING_PADDING + STROKE_WIDTH),
    );

    const cropWidth = Math.max(1, paddedMaxX - paddedMinX);
    const cropHeight = Math.max(1, paddedMaxY - paddedMinY);
    const scale = Math.min(1, MAX_WIDTH / cropWidth, MAX_HEIGHT / cropHeight);

    const exportCanvas = document.createElement('canvas');
    exportCanvas.width = Math.max(1, Math.round(cropWidth * scale));
    exportCanvas.height = Math.max(1, Math.round(cropHeight * scale));

    const exportCtx = exportCanvas.getContext('2d');
    if (!exportCtx) {
      throw new Error('Canvas export is not available');
    }

    exportCtx.clearRect(0, 0, exportCanvas.width, exportCanvas.height);
    exportCtx.drawImage(
      canvas,
      paddedMinX,
      paddedMinY,
      cropWidth,
      cropHeight,
      0,
      0,
      exportCanvas.width,
      exportCanvas.height,
    );

    const file = await canvasToPngFile(exportCanvas, 'signature-drawn.png');
    if (file.size > MAX_PROCESSED_FILE_SIZE) {
      throw new Error(
        'Drawn signature is too large after processing. Please clear and try again.',
      );
    }

    return file;
  };

  const handleFileChange = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;

    try {
      const processedFile = await prepareUploadFile(file);
      clearDrawingPad();
      await setPreparedFile(processedFile);
    } catch (error) {
      resetSelection();
      setUploadError(
        error instanceof Error ? error.message : 'Invalid image file',
      );
      e.target.value = '';
    }
  };

  const handleUseDrawing = async () => {
    if (!hasDrawing) {
      setUploadError('Please draw your signature first');
      return;
    }

    try {
      if (fileInputRef.current) {
        fileInputRef.current.value = '';
      }

      const file = await exportDrawingAsFile();
      await setPreparedFile(file);
    } catch (error) {
      setUploadError(
        error instanceof Error ? error.message : 'Failed to prepare drawing',
      );
    }
  };

  const handleModeChange = (mode: SignatureInputMode) => {
    setInputMode(mode);
    resetSelection();

    if (fileInputRef.current) {
      fileInputRef.current.value = '';
    }

    if (mode === 'draw') {
      clearDrawingPad();
    }
  };

  const handleUpload = () => {
    if (!selectedFile) return;
    uploadMutation.mutate(selectedFile);
  };

  const shouldUseModalEditor =
    useModalForExistingSignature && !!signatureData?.hasSignature;

  const isEditorVisible = shouldUseModalEditor ? isEditorOpen : true;

  const renderEditor = () => (
    <div className="space-y-4">
      <div>
        <p className="mb-2 text-sm font-medium text-gray-700">
          Choose Signature Source
        </p>
        <div className="inline-flex rounded-lg border border-gray-200 bg-gray-50 p-1">
          <button
            type="button"
            onClick={() => handleModeChange('upload')}
            className={`rounded-md px-4 py-2 text-sm font-medium transition-colors ${
              inputMode === 'upload'
                ? 'bg-white text-blue-700 shadow-sm'
                : 'text-gray-600 hover:text-gray-900'
            }`}
          >
            Upload Image
          </button>
          <button
            type="button"
            onClick={() => handleModeChange('draw')}
            className={`rounded-md px-4 py-2 text-sm font-medium transition-colors ${
              inputMode === 'draw'
                ? 'bg-white text-blue-700 shadow-sm'
                : 'text-gray-600 hover:text-gray-900'
            }`}
          >
            Draw Signature
          </button>
        </div>
      </div>

      {inputMode === 'upload' ? (
        <div>
          <label className="mb-2 block text-sm font-medium text-gray-700">
            {signatureData?.hasSignature ? 'Update Signature' : 'Upload Signature'}
          </label>
          <input
            ref={fileInputRef}
            type="file"
            accept="image/png,image/jpeg,image/jpg,image/webp,image/svg+xml,.svg"
            onChange={handleFileChange}
            className="block w-full cursor-pointer text-sm text-gray-500 file:mr-4 file:rounded-lg file:border-0 file:bg-blue-50 file:px-4 file:py-2 file:text-sm file:font-semibold file:text-blue-700 hover:file:bg-blue-100"
          />
          <p className="mt-2 text-xs text-gray-500">
            PNG, JPG, JPEG, WEBP, or SVG. Raster uploads are auto-resized to
            {` ${MAX_WIDTH}x${MAX_HEIGHT}px`} and stored as optimized PNG.
          </p>
        </div>
      ) : (
        <div className="space-y-3">
          <div>
            <p className="mb-2 text-sm font-medium text-gray-700">
              Draw Signature
            </p>
            <div className="overflow-hidden rounded-xl border-2 border-dashed border-blue-200 bg-[linear-gradient(180deg,#ffffff_0%,#f8fbff_100%)] p-3">
              <canvas
                ref={canvasRef}
                width={CANVAS_WIDTH}
                height={CANVAS_HEIGHT}
                onPointerDown={handlePointerDown}
                onPointerMove={handlePointerMove}
                onPointerUp={stopDrawing}
                onPointerCancel={stopDrawing}
                onPointerLeave={stopDrawing}
                className="h-48 w-full touch-none rounded-lg bg-white shadow-inner"
              />
            </div>
            <p className="mt-2 text-xs text-gray-500">
              Draw with mouse, touch, or stylus. We crop the empty area and
              upload it as a transparent PNG.
            </p>
          </div>

          <div className="flex gap-3">
            <button
              type="button"
              onClick={handleUseDrawing}
              className="flex-1 rounded-lg bg-blue-50 px-4 py-2.5 text-sm font-medium text-blue-700 transition-colors hover:bg-blue-100"
            >
              Use Drawing
            </button>
            <button
              type="button"
              onClick={() => {
                clearDrawingPad();
                resetSelection();
              }}
              className="rounded-lg bg-gray-100 px-4 py-2.5 text-sm font-medium text-gray-700 transition-colors hover:bg-gray-200"
            >
              Clear Pad
            </button>
          </div>
        </div>
      )}
    </div>
  );

  return (
    <div className="rounded-xl border bg-white p-6 shadow-sm">
      <div className="mb-6 flex items-center justify-between">
        <div>
          <h2 className="text-lg font-semibold text-gray-900">
            Digital Signature
          </h2>
          <p className="mt-1 text-sm text-gray-500">
            {signatureData?.hasSignature
              ? 'Upload or draw a new signature for document approval'
              : 'Upload or draw your signature for document approval'}
          </p>
        </div>
        {signatureData?.hasSignature && (
          <div className="flex items-center gap-2">
            <div className="h-3 w-3 rounded-full bg-green-500"></div>
            <span className="text-sm font-medium text-green-700">Active</span>
          </div>
        )}
      </div>

      {signatureData?.hasSignature && !preview && (
        <div className="mb-6">
          <p className="mb-3 text-sm font-medium text-gray-700">
            Current Signature:
          </p>
          <div className="rounded-lg border-2 border-gray-200 bg-linear-to-br from-gray-50 to-white p-6">
            {signatureLoading ? (
              <div className="flex h-32 items-center justify-center">
                <div className="h-8 w-8 animate-spin rounded-full border-4 border-blue-500 border-t-transparent"></div>
              </div>
            ) : signatureData?.signatureUrl ? (
              <div className="flex items-center justify-center">
                {/* eslint-disable-next-line @next/next/no-img-element */}
                <img
                  src={signatureData.signatureUrl}
                  alt="Current signature"
                  className="max-h-40 rounded border border-gray-300 bg-white p-2"
                />
              </div>
            ) : null}
          </div>
        </div>
      )}

      {preview && (
        <div className="mb-6">
          <p className="mb-3 text-sm font-medium text-gray-700">
            {signatureData?.hasSignature ? 'New Signature Preview:' : 'Preview:'}
          </p>
          <div className="rounded-lg border-2 border-blue-500 bg-linear-to-br from-blue-50 to-white p-6">
            <div className="flex items-center justify-center">
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img
                src={preview}
                alt="Signature preview"
                className="max-h-40 rounded border border-gray-300 bg-white p-2"
              />
            </div>
          </div>
        </div>
      )}

      <div className="space-y-4">
        {shouldUseModalEditor ? (
          <div className="rounded-lg border border-gray-200 bg-gray-50 p-4">
            <p className="text-sm text-gray-600">
              Your current signature is active. Open the editor when you want to
              replace it with a new upload or drawing.
            </p>
            <button
              type="button"
              onClick={() => {
                setIsEditorOpen(true);
                setUploadError(null);
                uploadMutation.reset();
              }}
              className="mt-4 inline-flex rounded-lg bg-blue-600 px-4 py-2.5 text-sm font-medium text-white transition-colors hover:bg-blue-700"
            >
              Update Your Signature
            </button>
          </div>
        ) : (
          renderEditor()
        )}

        {!shouldUseModalEditor && uploadError && (
          <div className="flex items-start gap-2 rounded-lg border border-red-200 bg-red-50 p-3 text-sm text-red-600">
            <svg className="mt-0.5 h-5 w-5 shrink-0" fill="currentColor" viewBox="0 0 20 20">
              <path fillRule="evenodd" d="M10 18a8 8 0 100-16 8 8 0 000 16zM8.707 7.293a1 1 0 00-1.414 1.414L8.586 10l-1.293 1.293a1 1 0 101.414 1.414L10 11.414l1.293 1.293a1 1 0 001.414-1.414L11.414 10l1.293-1.293a1 1 0 00-1.414-1.414L10 8.586 8.707 7.293z" clipRule="evenodd" />
            </svg>
            <span>{uploadError}</span>
          </div>
        )}

        {uploadMutation.isSuccess && (
          <div className="flex items-start gap-2 rounded-lg border border-green-200 bg-green-50 p-3 text-sm text-green-600">
            <svg className="mt-0.5 h-5 w-5 shrink-0" fill="currentColor" viewBox="0 0 20 20">
              <path fillRule="evenodd" d="M10 18a8 8 0 100-16 8 8 0 000 16zm3.707-9.293a1 1 0 00-1.414-1.414L9 10.586 7.707 9.293a1 1 0 00-1.414 1.414l2 2a1 1 0 001.414 0l4-4z" clipRule="evenodd" />
            </svg>
            <span>
              Signature {signatureData?.hasSignature ? 'updated' : 'uploaded'}{' '}
              successfully!
            </span>
          </div>
        )}

        {!shouldUseModalEditor && selectedFile && (
          <div className="flex gap-3 pt-2">
            <button
              type="button"
              onClick={handleUpload}
              disabled={uploadMutation.isPending}
              className="flex-1 rounded-lg bg-blue-600 px-4 py-2.5 text-sm font-medium text-white transition-colors hover:bg-blue-700 disabled:cursor-not-allowed disabled:opacity-50"
            >
              {uploadMutation.isPending ? (
                <span className="flex items-center justify-center gap-2">
                  <div className="h-4 w-4 animate-spin rounded-full border-2 border-white border-t-transparent"></div>
                  Uploading...
                </span>
              ) : signatureData?.hasSignature ? (
                'Update Signature'
              ) : (
                'Upload Signature'
              )}
            </button>
            <button
              type="button"
              onClick={() => {
                resetSelection();
                if (inputMode === 'draw') {
                  clearDrawingPad();
                }
              }}
              disabled={uploadMutation.isPending}
              className="rounded-lg bg-gray-100 px-4 py-2.5 text-sm font-medium text-gray-700 transition-colors hover:bg-gray-200 disabled:opacity-50"
            >
              Cancel
            </button>
          </div>
        )}
      </div>

      {shouldUseModalEditor && isEditorVisible && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 px-4">
          <div className="max-h-[90vh] w-full max-w-2xl overflow-y-auto rounded-2xl bg-white shadow-2xl">
            <div className="flex items-center justify-between border-b border-gray-200 px-6 py-4">
              <div>
                <h3 className="text-lg font-semibold text-gray-900">
                  Update Signature
                </h3>
                <p className="mt-1 text-sm text-gray-500">
                  Upload an image or draw a fresh signature.
                </p>
              </div>
              <button
                type="button"
                onClick={() => {
                  setIsEditorOpen(false);
                  resetSelection();
                  clearDrawingPad();
                }}
                className="rounded-md p-2 text-gray-500 transition-colors hover:bg-gray-100 hover:text-gray-900"
                aria-label="Close signature editor"
              >
                <svg
                  className="h-5 w-5"
                  fill="none"
                  stroke="currentColor"
                  viewBox="0 0 24 24"
                >
                  <path
                    strokeLinecap="round"
                    strokeLinejoin="round"
                    strokeWidth="2"
                    d="M6 18L18 6M6 6l12 12"
                  />
                </svg>
              </button>
            </div>

            <div className="space-y-4 px-6 py-5">
              {renderEditor()}

              {uploadError && (
                <div className="flex items-start gap-2 rounded-lg border border-red-200 bg-red-50 p-3 text-sm text-red-600">
                  <svg className="mt-0.5 h-5 w-5 shrink-0" fill="currentColor" viewBox="0 0 20 20">
                    <path fillRule="evenodd" d="M10 18a8 8 0 100-16 8 8 0 000 16zM8.707 7.293a1 1 0 00-1.414 1.414L8.586 10l-1.293 1.293a1 1 0 101.414 1.414L10 11.414l1.293 1.293a1 1 0 001.414-1.414L11.414 10l1.293-1.293a1 1 0 00-1.414-1.414L10 8.586 8.707 7.293z" clipRule="evenodd" />
                  </svg>
                  <span>{uploadError}</span>
                </div>
              )}

              {selectedFile && (
                <div className="flex gap-3 pt-2">
                  <button
                    type="button"
                    onClick={handleUpload}
                    disabled={uploadMutation.isPending}
                    className="flex-1 rounded-lg bg-blue-600 px-4 py-2.5 text-sm font-medium text-white transition-colors hover:bg-blue-700 disabled:cursor-not-allowed disabled:opacity-50"
                  >
                    {uploadMutation.isPending ? (
                      <span className="flex items-center justify-center gap-2">
                        <div className="h-4 w-4 animate-spin rounded-full border-2 border-white border-t-transparent"></div>
                        Uploading...
                      </span>
                    ) : (
                      'Update Signature'
                    )}
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      resetSelection();
                      if (inputMode === 'draw') {
                        clearDrawingPad();
                      }
                    }}
                    disabled={uploadMutation.isPending}
                    className="rounded-lg bg-gray-100 px-4 py-2.5 text-sm font-medium text-gray-700 transition-colors hover:bg-gray-200 disabled:opacity-50"
                  >
                    Cancel
                  </button>
                </div>
              )}
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
