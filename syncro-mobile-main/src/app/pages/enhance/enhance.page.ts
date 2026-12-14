import { Component, Input } from '@angular/core';
import { ActivatedRoute, Router } from '@angular/router';
import { ModalController } from '@ionic/angular';
import { SupabaseService } from '../../services/supabase';
import { AuthRoleService } from '../../services/auth-role.service';

@Component({
  selector: 'app-enhance',
  templateUrl: './enhance.page.html',
  styleUrls: ['./enhance.page.scss', './department-review.page.scss'],
  standalone: false
})
export class EnhancePage {

  @Input() post: any;
  @Input() departmentMode = false;
  @Input() viewOnly = false;
  @Input() organizationName = '';

  selectedProvider = 'openai';

  tone = 'formal';

  enhancedText = '';

  captionDraft = '';

  isCaptionEditorOpen = false;

  isRevisionModalOpen = false;

  revisionInstructions = '';

  dismissReviewAfterRevision = false;

  feedback = '';

  decision = 'approve';

  allowPairActions = false;

  allowDepartmentActions = false;

  isSubmitting = false;

  showPostedOption = false;

  isDepartmentRoute = false;
  loadingSubmission = false;
  loadError = '';

  constructor(
    private modalCtrl: ModalController,
    private supabaseService: SupabaseService,
    private route: ActivatedRoute,
    private router: Router,
    private authRole: AuthRoleService
  ) {}

  ngOnInit() {
    void this.initialize();
  }

  private async initialize() {
    const submissionId = this.route.snapshot.paramMap.get('id');
    this.isDepartmentRoute = !!submissionId;

    if (this.isDepartmentRoute) {
      this.departmentMode = true;
      const state = history.state as {
        post?: any;
        viewOnly?: boolean;
        organizationName?: string;
      };
      this.post = state.post || null;
      this.viewOnly = state.viewOnly === true;
      this.organizationName = state.organizationName || '';

      if (!this.post) {
        await this.loadDepartmentSubmission(submissionId as string);
      }

      if (this.post) {
        const status = this.getDepartmentStatus();
        this.viewOnly = this.viewOnly || !['pending', 'revision_requested'].includes(status);
      }
    }

    this.post = this.post || {};
    this.enhancedText =
      this.post.enhanced_caption || this.post.original_caption || '';

    // If submission is already approved, show option to post it
    this.showPostedOption = this.post.status === 'approved' || this.post.workflow_status === 'approved';

    // If already approved and showing enhanced, use that
    if (this.showPostedOption && this.post.enhanced_caption) {
      this.enhancedText = this.post.enhanced_caption;
    }

    this.authRole.canPerformPairActions().then(flag => {
      this.allowPairActions = !this.viewOnly && !!flag;
    }).catch(() => { this.allowPairActions = false; });
    this.authRole.isDepartment().then(flag => {
      this.allowDepartmentActions = this.departmentMode && !this.viewOnly && !!flag;
    }).catch(() => { this.allowDepartmentActions = false; });

  }

  private async loadDepartmentSubmission(submissionId: string) {
    this.loadingSubmission = true;
    this.loadError = '';
    try {
      const { data, error } = await this.supabaseService.getDepartmentOrganizations();
      if (error) throw error;

      const organization = (data || []).find((item: any) =>
        (item.submissions || []).some((submission: any) => String(submission.id) === submissionId)
      );
      this.post = organization?.submissions?.find(
        (submission: any) => String(submission.id) === submissionId
      ) || null;
      if (organization) {
        this.organizationName = organization.profile_name || organization.name || organization.username || '';
      }
      if (!this.post) {
        this.loadError = 'This submission could not be found in your department.';
      }
    } catch (error: any) {
      console.error('Could not load department submission:', error);
      this.loadError = error?.message || 'Could not load this submission. Please try again.';
    } finally {
      this.loadingSubmission = false;
    }
  }

  getDepartmentStatus(): string {
    const workflowStatus = String(this.post?.workflow_status || '').toLowerCase();
    const status = String(this.post?.status || '').toLowerCase();
    if (workflowStatus === 'revision_requested' || (workflowStatus === 'rejected' && status === 'pending')) {
      return 'revision_requested';
    }
    if (workflowStatus === 'rejected') return workflowStatus;
    return status || workflowStatus || 'unknown';
  }

  getDepartmentStatusLabel(): string {
    const status = this.getDepartmentStatus();
    if (status === 'revision_requested') return 'Needs revision';
    if (status === 'in_review' || status === 'submitted') return 'In review';
    if (status === 'approved' || status === 'completed') return 'Approved';
    return status.charAt(0).toUpperCase() + status.slice(1).replace('_', ' ');
  }

  close() {
    if (this.isDepartmentRoute) {
      void this.router.navigateByUrl('/department/organizations');
      return;
    }
    this.modalCtrl.dismiss();
  }

  openCaptionEditor() {
    this.captionDraft = this.enhancedText;
    this.isCaptionEditorOpen = true;
  }

  cancelCaptionEdit() {
    this.isCaptionEditorOpen = false;
  }

  openRevisionModal() {
    this.revisionInstructions = this.feedback;
    this.isRevisionModalOpen = true;
  }

  cancelRevisionModal() {
    this.isRevisionModalOpen = false;
  }

  async requestRevision() {
    const instructions = this.revisionInstructions.trim();
    if (!instructions) {
      alert('Please add revision instructions.');
      return;
    }

    await this.submitDepartmentDecision('revision_requested', instructions);
  }

  onRevisionModalDismiss() {
    if (this.dismissReviewAfterRevision) {
      this.dismissReviewAfterRevision = false;
      this.modalCtrl.dismiss({ refreshed: true });
    }
  }

  async saveCaptionEdit() {
    if (!this.allowDepartmentActions) {
      alert('This action is restricted.');
      return;
    }

    const caption = this.captionDraft.trim();
    if (!caption) {
      alert('Caption cannot be empty.');
      return;
    }

    this.isSubmitting = true;
    try {
      const result = await this.supabaseService.reviewDepartmentSubmission(
        this.post.id,
        caption,
        '',
        'save_draft'
      );
      if (result.error) {
        throw result.error;
      }

      this.enhancedText = caption;
      this.captionDraft = caption;
      this.post.enhanced_caption = caption;
      this.isCaptionEditorOpen = false;
      alert('Caption saved successfully.');
    } catch (e: any) {
      console.error('Could not save edited caption:', e);
      alert('Failed to save caption: ' + (e?.message || 'Unknown error'));
    } finally {
      this.isSubmitting = false;
    }
  }

  // MOCK AI
  generateAI() {

    this.enhancedText = `✨ ${this.post.original_caption}

This version is more engaging, professional, and polished.`;

  }

  async submitDepartmentDecision(
    decision: 'approved' | 'revision_requested' | 'rejected',
    decisionFeedback = this.feedback
  ) {
    if (!this.allowDepartmentActions) {
      alert('This action is restricted.');
      return;
    }

    if (decision === 'approved' && this.enhancedText.trim().length < 10) {
      alert('Enhanced caption must be at least 10 characters');
      return;
    }

    this.isSubmitting = true;

    try {
      const result = await this.supabaseService.reviewDepartmentSubmission(
        this.post.id,
        this.enhancedText,
        decisionFeedback,
        decision
      );
      if (result.error) {
        throw result.error;
      }

      const notificationResult = await this.supabaseService.notifySubmissionStatus(this.post.id, decision);
      if (notificationResult.error) {
        console.error('Department review was saved, but the organization could not be notified:', notificationResult.error);
      }

      const messages = {
        approved: 'Submission approved by the department successfully!',
        revision_requested: 'Submission sent back for revision successfully!',
        rejected: 'Submission rejected by the department successfully!'
      };
      alert(messages[decision]);
      if (decision === 'revision_requested') {
        this.isRevisionModalOpen = false;
        if (this.isDepartmentRoute) {
          await this.router.navigateByUrl('/department/organizations');
        } else {
          this.dismissReviewAfterRevision = true;
        }
      } else {
        this.finishDepartmentReview();
      }
    } catch (e: any) {
      console.error('Department review submission error:', e);
      alert('Failed to submit department review: ' + (e?.message || 'Unknown error'));
    } finally {
      this.isSubmitting = false;
    }
  }

  private finishDepartmentReview() {
    if (this.isDepartmentRoute) {
      void this.router.navigateByUrl('/department/organizations');
    } else {
      this.modalCtrl.dismiss({ refreshed: true });
    }
  }

  // SUBMIT REVIEW (Approve, Reject, or Mark as Posted)
  async submitReview() {

    // Validation
    if (!this.allowPairActions || this.departmentMode) {
      alert('This action is restricted.');
      return;
    }

    if (this.decision === 'approve' && this.enhancedText.trim().length < 10) {
      alert('Enhanced caption must be at least 10 characters');
      return;
    }

    this.isSubmitting = true;

    try {
      // Prepare update object
      const updateObj: any = {
        pair_feedback: this.feedback,
        reviewed_at: new Date()
      };

      // Handle different decisions
      if (this.decision === 'approve') {
        updateObj.enhanced_caption = this.enhancedText;
        updateObj.status = 'approved';
        updateObj.workflow_status = 'approved';
      } else if (this.decision === 'reject') {
        updateObj.status = 'pending';
        updateObj.workflow_status = 'rejected';
      } else if (this.decision === 'posted') {
        // Mark as posted (already approved)
        updateObj.status = 'posted';
        updateObj.workflow_status = 'posted';
        updateObj.posted_at = new Date();
      }

      // Update submission
      const { data, error } =
        await this.supabaseService.supabase
          .from('submissions')
          .update(updateObj)
          .eq('id', this.post.id);

      console.log('✅ Review submitted:', data);
      console.log('Review error:', error);

      if (error) {
        throw error;
      }

      const decision = this.decision === 'reject'
        ? 'rejected'
        : this.decision === 'posted'
          ? 'posted'
          : 'approved';
      const notificationResult = await this.supabaseService.notifySubmissionStatus(this.post.id, decision);
      if (notificationResult.error) {
        console.error('Review was saved, but the organization could not be notified:', notificationResult.error);
      }

      this.isSubmitting = false;

      // Show success and close
      alert(`Submission ${this.decision === 'approve' ? 'approved' : this.decision === 'reject' ? 'rejected' : 'posted'} successfully!`);
      this.modalCtrl.dismiss({ refreshed: true });

    } catch (e: any) {
      this.isSubmitting = false;
      console.error('Review submission error:', e);
      alert('Failed to submit review: ' + (e?.message || 'Unknown error'));
    }
  }
}