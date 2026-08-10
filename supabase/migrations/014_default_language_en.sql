-- 011_user_settings.sql'dagi preferred_language default qiymati 'uz' edi;
-- endi yangi (hali til tanlamagan) foydalanuvchilar uchun standart til
-- inglizcha bo'lishi kerak. Mavjud qatorlarga tegilmaydi -- faqat yangi
-- qator qo'shilganda (masalan Sozlamalar sahifasi birinchi marta saqlanganda)
-- ishlatiladigan default o'zgaradi.
--
-- Run this whole file once in the Supabase SQL Editor, after 013_outreach_settings.sql.

alter table user_settings alter column preferred_language set default 'en';
