import { useId, useState } from 'react';

const addNewValue = '__add_new_category__';

interface GalleryCategoryFieldProps {
  value: string;
  categories: string[];
  onChange: (category: string) => void;
}

export function GalleryCategoryField({ value, categories, onChange }: GalleryCategoryFieldProps) {
  const [addingNew, setAddingNew] = useState(false);
  const fieldId = useId();

  return <div className="admin-category-field">
    <label htmlFor={`${fieldId}-select`}>Category</label>
      <select id={`${fieldId}-select`} value={addingNew ? addNewValue : value} required onChange={event => {
        if (event.target.value === addNewValue) {
          setAddingNew(true);
          onChange('');
        } else {
          setAddingNew(false);
          onChange(event.target.value);
        }
      }}>
        <option value="" disabled>Choose a category</option>
        {categories.map(category => <option key={category} value={category}>{category}</option>)}
        <option value={addNewValue}>Add new category…</option>
      </select>
    {addingNew && <><label htmlFor={`${fieldId}-new`}>New category</label>
      <input id={`${fieldId}-new`} value={value} onChange={event => onChange(event.target.value)} maxLength={80} required autoFocus placeholder="Name the new category" /></>}
  </div>;
}
