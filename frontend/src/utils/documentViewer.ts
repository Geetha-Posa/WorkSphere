import { apiFetch } from '../api/client';

const extractFilename = (contentDisposition: string, fallback?: string): string => {
  if (contentDisposition) {
    const utf8Match = contentDisposition.match(/filename\*=UTF-8''([^;]+)/i);
    if (utf8Match && utf8Match[1]) {
      try {
        return decodeURIComponent(utf8Match[1].trim());
      } catch {
        // Fallback to standard filename parsing
      }
    }
    const quotedMatch = contentDisposition.match(/filename="([^"]+)"/i);
    if (quotedMatch && quotedMatch[1]) {
      return quotedMatch[1].trim();
    }
    const plainMatch = contentDisposition.match(/filename=([^;]+)/i);
    if (plainMatch && plainMatch[1]) {
      return plainMatch[1].trim();
    }
  }
  return fallback && fallback.trim() ? fallback.trim() : 'document';
};

const triggerBlobDownload = (objectUrl: string, filename: string): void => {
  const link = document.createElement('a');
  link.href = objectUrl;
  link.download = filename;
  link.style.display = 'none';
  document.body.appendChild(link);
  link.click();
  document.body.removeChild(link);
};

/**
 * Fetches /api/tasks/:id/file with the auth token as a Blob and opens previewable
 * files (PDF/image) in a new tab or triggers a download for other file types.
 * Revokes the object URL afterward.
 */
export async function viewTaskDocument(
  taskId: string,
  fallbackFilename?: string
): Promise<{ abortedAuth?: boolean }> {
  const response = await apiFetch(`/api/tasks/${encodeURIComponent(taskId)}/file`);

  if (response.status === 401) {
    return { abortedAuth: true };
  }

  if (response.status === 404) {
    throw new Error("Document not found or you don't have access");
  }

  if (!response.ok) {
    const data = await response.json().catch(() => ({}));
    throw new Error(data.message || 'Failed to load document. Please try again.');
  }

  const blob = await response.blob();
  const contentType = (
    response.headers.get('Content-Type') ||
    blob.type ||
    'application/octet-stream'
  ).toLowerCase();
  const contentDisposition = response.headers.get('Content-Disposition') || '';
  const filename = extractFilename(contentDisposition, fallbackFilename);

  const isAttachment = contentDisposition.toLowerCase().trim().startsWith('attachment');
  const isPreviewable =
    !isAttachment &&
    (contentType.includes('application/pdf') || contentType.startsWith('image/'));

  const objectUrl = URL.createObjectURL(blob);

  if (isPreviewable) {
    const opened = window.open(objectUrl, '_blank', 'noopener,noreferrer');
    if (!opened) {
      // Fallback if popups are blocked
      triggerBlobDownload(objectUrl, filename);
    }
    setTimeout(() => {
      URL.revokeObjectURL(objectUrl);
    }, 60000);
  } else {
    triggerBlobDownload(objectUrl, filename);
    setTimeout(() => {
      URL.revokeObjectURL(objectUrl);
    }, 1000);
  }

  return {};
}
