/**
 * Input sanitization utilities to prevent XSS attacks.
 * Used on both form text inputs and file uploads.
 */

/**
 * Strip HTML tags and dangerous patterns from a string.
 * Removes <script>, <iframe>, event handlers (onerror, onclick, etc.),
 * javascript: URIs, and all other HTML tags.
 */
export function sanitizeText(input: string): string {
  if (!input || typeof input !== 'string') return input;

  return (
    input
      // Remove script tags and their content
      .replace(/<script\b[^<]*(?:(?!<\/script>)<[^<]*)*<\/script>/gi, '')
      // Remove iframe tags and their content
      .replace(/<iframe\b[^<]*(?:(?!<\/iframe>)<[^<]*)*<\/iframe>/gi, '')
      // Remove style tags and their content
      .replace(/<style\b[^<]*(?:(?!<\/style>)<[^<]*)*<\/style>/gi, '')
      // Remove event handlers (on*)
      .replace(/\s*on\w+\s*=\s*(?:"[^"]*"|'[^']*'|[^\s>]*)/gi, '')
      // Remove javascript: and data: URIs
      .replace(/(?:javascript|data)\s*:/gi, '')
      // Remove all remaining HTML tags
      .replace(/<\/?[^>]+(>|$)/g, '')
      // Remove HTML character entities that could be used for XSS
      .replace(/&#?[\w]+;/g, (match) => {
        // Allow common safe entities
        const safeEntities = [
          '&amp;',
          '&lt;',
          '&gt;',
          '&quot;',
          '&apos;',
          '&#39;',
          '&nbsp;',
          '&ndash;',
          '&mdash;',
          '&lsquo;',
          '&rsquo;',
          '&ldquo;',
          '&rdquo;',
          '&hellip;',
          '&trade;',
          '&copy;',
          '&reg;',
          '&deg;',
          '&plusmn;',
          '&times;',
          '&divide;',
          '&infin;',
          '&ne;',
          '&le;',
          '&ge;',
          '&rarr;',
          '&larr;',
          '&uarr;',
          '&darr;',
          '&#8377;', // ₹
        ];
        return safeEntities.includes(match.toLowerCase()) ? match : '';
      })
      .trim()
  );
}

/**
 * Sanitize a form data object — strips HTML/XSS from all string values (shallow).
 */
export function sanitizeFormData<T extends Record<string, unknown>>(data: T): T {
  const sanitized = { ...data };
  for (const key of Object.keys(sanitized)) {
    const value = sanitized[key];
    if (typeof value === 'string') {
      (sanitized as Record<string, unknown>)[key] = sanitizeText(value);
    }
  }
  return sanitized;
}

/**
 * Validate an image file is actually an image by checking its magic bytes.
 * Prevents uploading disguised files (e.g. HTML or SVG files renamed to .png).
 *
 * @returns true if the file header matches a known image format
 */
export async function validateImageFile(file: File): Promise<{ valid: boolean; error?: string }> {
  // Check MIME type
  const allowedMimeTypes = ['image/png', 'image/jpeg', 'image/jpg', 'image/webp', 'image/svg+xml'];
  if (!allowedMimeTypes.includes(file.type)) {
    return { valid: false, error: 'Only PNG, JPG, JPEG, WEBP, and SVG images are allowed' };
  }

  // Check file extension
  const extension = file.name.split('.').pop()?.toLowerCase();
  const allowedExtensions = ['png', 'jpg', 'jpeg', 'webp', 'svg'];
  if (!extension || !allowedExtensions.includes(extension)) {
    return { valid: false, error: 'Invalid file extension. Only .png, .jpg, .jpeg, .webp, and .svg are allowed' };
  }

  // Check filename for suspicious patterns
  const suspiciousPatterns = /[<>'";&|`$(){}[\]]/;
  if (suspiciousPatterns.test(file.name)) {
    return { valid: false, error: 'Filename contains invalid characters' };
  }

  if (file.type === 'image/svg+xml') {
    const content = await file.text();
    const normalized = content.replace(/^\uFEFF/, '').trimStart();

    const hasSvgTag =
      normalized.startsWith('<svg') ||
      /<svg[\s>]/i.test(normalized) ||
      /^<\?xml[\s\S]*?<svg[\s>]/i.test(normalized);

    if (!hasSvgTag) {
      return { valid: false, error: 'The SVG file does not contain a valid <svg> element' };
    }

    const blockedPatterns = [
      /<script[\s>]/i,
      /<foreignObject[\s>]/i,
      /<!DOCTYPE/i,
      /<!ENTITY/i,
      /\son\w+\s*=/i,
      /(?:javascript|data)\s*:/i,
    ];

    if (blockedPatterns.some((pattern) => pattern.test(normalized))) {
      return { valid: false, error: 'The SVG contains unsupported or unsafe content' };
    }

    return { valid: true };
  }

  // Read first bytes to verify magic number (file signature)
  const buffer = await file.slice(0, 16).arrayBuffer();
  const bytes = new Uint8Array(buffer);

  const isPng =
    bytes[0] === 0x89 &&
    bytes[1] === 0x50 &&
    bytes[2] === 0x4e &&
    bytes[3] === 0x47;

  const isJpeg = bytes[0] === 0xff && bytes[1] === 0xd8 && bytes[2] === 0xff;

  const isWebp =
    bytes[0] === 0x52 &&
    bytes[1] === 0x49 &&
    bytes[2] === 0x46 &&
    bytes[3] === 0x46 &&
    bytes[8] === 0x57 &&
    bytes[9] === 0x45 &&
    bytes[10] === 0x42 &&
    bytes[11] === 0x50;

  if (!isPng && !isJpeg && !isWebp) {
    return {
      valid: false,
      error: 'File content does not match a valid image format. The file may be corrupted or disguised.',
    };
  }

  return { valid: true };
}
