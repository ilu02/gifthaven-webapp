import { useEffect, useState } from 'react';
import { maxInspirationBytes, maxInspirationFiles, validateInspirationFiles } from '../../services/storageService';

interface Props {
  files: File[];
  onChange: (files: File[]) => void;
  onError: (message: string | null) => void;
}

export default function ImageSelection({ files, onChange, onError }: Props) {
  const [previews, setPreviews] = useState<string[]>([]);

  useEffect(() => {
    const urls = files.map((file) => URL.createObjectURL(file));
    setPreviews(urls);
    return () => urls.forEach(URL.revokeObjectURL);
  }, [files]);

  function addFiles(event: React.ChangeEvent<HTMLInputElement>) {
    const next = [...files, ...Array.from(event.target.files ?? [])];
    const error = validateInspirationFiles(next);
    onError(error);
    if (!error) onChange(next);
    event.target.value = '';
  }

  return <div className="event-upload">
    <input id="inspiration-files" className="visually-hidden" type="file" accept="image/jpeg,image/png,image/webp" multiple onChange={addFiles} />
    <label className="event-upload-input" htmlFor="inspiration-files">
      <span className="event-upload-icon" aria-hidden="true">＋</span>
      <strong>Add inspiration images</strong>
      <span>JPG, PNG or WebP · up to {maxInspirationFiles} images · {maxInspirationBytes / 1024 / 1024} MB each</span>
    </label>
    {files.length > 0 && <ul className="event-upload-list" aria-label="Selected inspiration images">
      {files.map((file, index) => <li key={`${file.name}-${index}`}>
        <img src={previews[index]} alt="" />
        <div><strong>{file.name}</strong><span>{(file.size / 1024 / 1024).toFixed(1)} MB</span></div>
        <button type="button" onClick={() => { onChange(files.filter((_, fileIndex) => fileIndex !== index)); onError(null); }} aria-label={`Remove ${file.name}`}>Remove</button>
      </li>)}
    </ul>}
    <p className="event-help">Images are optional. Your request can be sent without them.</p>
  </div>;
}
