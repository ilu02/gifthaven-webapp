-- Preserve quotation history and internal notes when an administrator account
-- is removed. These attribution fields are optional; the business records are
-- owned by their enquiry/quotation, not by the account that created them.
alter table public.quotations
  drop constraint quotations_created_by_fkey,
  add constraint quotations_created_by_fkey
    foreign key (created_by) references public.profiles(id) on delete set null;

alter table public.quotation_status_history
  drop constraint quotation_status_history_changed_by_fkey,
  add constraint quotation_status_history_changed_by_fkey
    foreign key (changed_by) references public.profiles(id) on delete set null;

alter table public.enquiry_notes
  drop constraint enquiry_notes_author_id_fkey,
  add constraint enquiry_notes_author_id_fkey
    foreign key (author_id) references public.profiles(id) on delete set null;
