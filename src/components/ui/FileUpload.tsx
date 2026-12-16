import { useState, type ChangeEvent } from 'react';
import { Upload } from 'lucide-react';
import { UPLOAD_TYPES } from '../../lib/uploadTypes';

const ACCEPT = Object.keys(UPLOAD_TYPES)
  .map((ext) => `.${ext}`)
  .join(',');

/** File picker that uploads as soon as a file is chosen. The caller reports success or failure. */
export function FileUpload({ onUpload }: { onUpload: (file: File) => Promise<void> }) {
  const [uploadingName, setUploadingName] = useState<string | null>(null);

  const handleChange = async (e: ChangeEvent<HTMLInputElement>) => {
    const input = e.target;
    const file = input.files?.[0];
    if (!file) return;
    setUploadingName(file.name);
    try {
      await onUpload(file);
    } finally {
      input.value = ''; // so the same file can be chosen again
      setUploadingName(null);
    }
  };

  return (
    <div className="mb-4 flex flex-wrap items-center gap-3 text-xs">
      <label className="inline-flex cursor-pointer items-center gap-2 bg-[var(--studio-accent)] px-3 py-2 font-medium text-[var(--studio-on-accent)] focus-within:outline focus-within:outline-2 focus-within:outline-offset-2 focus-within:outline-[var(--studio-accent)] has-[:disabled]:cursor-wait has-[:disabled]:opacity-60">
        <Upload className="h-3.5 w-3.5" aria-hidden="true" />
        Upload file
        <input type="file" className="sr-only" accept={ACCEPT} disabled={uploadingName !== null} onChange={handleChange} />
      </label>
      <span role="status" className="text-[#52525B] dark:text-[#A1A1AA]">
        {uploadingName
          ? `Uploading ${uploadingName}…`
          : 'Video, audio, image, subtitle, script or document, up to 200 MB. The same name adds a new version.'}
      </span>
    </div>
  );
}
