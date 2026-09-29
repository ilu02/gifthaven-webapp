-- pgcrypto is installed in the extensions schema. The original quotation
-- function used an empty search_path, so its unqualified gen_random_bytes
-- call fails when sending a quotation. Keep the definer path limited to the
-- trusted extensions schema; all application relations remain qualified.
alter function public.send_quotation(uuid) set search_path = extensions;
