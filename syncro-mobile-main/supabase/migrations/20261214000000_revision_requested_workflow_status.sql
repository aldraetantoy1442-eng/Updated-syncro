ALTER TABLE public.submissions
  DROP CONSTRAINT IF EXISTS submissions_workflow_status_check;

ALTER TABLE public.submissions
  ADD CONSTRAINT submissions_workflow_status_check
    CHECK (
      workflow_status IN (
        'submitted',
        'dept_approved',
        'under_peer_review',
        'revised',
        'revision_requested',
        'approved',
        'rejected',
        'posted'
      )
    );

NOTIFY pgrst, 'reload schema';
