import { Component, OnInit } from '@angular/core';
import { ModalController } from '@ionic/angular';
import { Router } from '@angular/router';
import { SupabaseService } from '../../services/supabase';
import { EnhancePage } from '../enhance/enhance.page';

@Component({
  selector: 'app-pair-all-submissions',
  templateUrl: './pair-all-submissions.page.html',
  styleUrls: ['./pair-all-submissions.page.scss'],
  standalone: false
})
export class PairAllSubmissionsPage implements OnInit {
  submissions: any[] = [];
  filteredSubmissions: any[] = [];
  searchQuery = '';
  filterStatus = '';
  loading = true;
  error = '';

  constructor(
    private supabaseService: SupabaseService,
    private modalCtrl: ModalController,
    private router: Router
  ) {}

  ngOnInit() {
    this.loadSubmissions();
  }

  async loadSubmissions() {
    this.loading = true;
    this.error = '';
    const { data, error } = await this.supabaseService.getSubmissions();

    if (error) {
      console.error('Could not load PAIR submissions:', error);
      this.error = error.message || 'Could not load submissions. Check your connection and try again.';
      this.submissions = [];
      this.filteredSubmissions = [];
      this.loading = false;
      return;
    }

    this.submissions = (data || []).map((submission) => ({
      ...submission,
      created_at: submission.created_at ? new Date(submission.created_at) : null,
      submitted_at: submission.submitted_at ? new Date(submission.submitted_at) : null,
      desired_post_at: submission.desired_post_at ? new Date(submission.desired_post_at) : null
    }));
    this.applyFilters();
    this.loading = false;
  }

  applyFilters() {
    const query = this.searchQuery.trim().toLowerCase();
    this.filteredSubmissions = this.submissions.filter((submission) => {
      const status = this.getStatus(submission);
      if (this.filterStatus && status !== this.filterStatus) return false;
      if (!query) return true;
      const content = [
        submission.original_caption,
        submission.enhanced_caption,
        submission.org_name,
        submission.user_id
      ].join(' ').toLowerCase();
      return content.includes(query);
    });
  }

  getStatus(submission: any): string {
    const workflowStatus = String(submission.workflow_status || '').toLowerCase();
    if (workflowStatus === 'rejected') return workflowStatus;
    return String(submission.status || workflowStatus).toLowerCase();
  }

  statusLabel(submission: any) {
    const status = this.getStatus(submission);
    if (status === 'submitted' || status === 'in_review') return 'In review';
    if (status === 'completed') return 'Approved';
    return status ? status.charAt(0).toUpperCase() + status.slice(1).replace('_', ' ') : 'Unknown';
  }

  statusColor(submission: any) {
    const status = this.getStatus(submission);
    if (status === 'pending') return 'warning';
    if (status === 'submitted' || status === 'in_review') return 'primary';
    if (status === 'approved' || status === 'completed') return 'success';
    if (status === 'rejected') return 'danger';
    if (status === 'posted') return 'tertiary';
    return 'medium';
  }

  viewDetails(submission: any) {
    this.router.navigateByUrl(`/submission-details?id=${submission.id}`);
  }

  async openEnhance(submission: any) {
    const modal = await this.modalCtrl.create({
      component: EnhancePage,
      componentProps: { post: submission }
    });
    await modal.present();
    await modal.onDidDismiss();
    await this.loadSubmissions();
  }

  async reject(submission: any) {
    const confirmed = confirm('Reject this submission?');
    if (!confirmed) return;

    this.error = '';
    const { error } = await this.supabaseService.supabase
      .from('submissions')
      .update({ status: 'pending', workflow_status: 'rejected' })
      .eq('id', submission.id);
    if (error) {
      console.error('Could not reject submission:', error);
      this.error = `Could not reject this submission: ${error.message}`;
      return;
    }
    await this.loadSubmissions();
  }
}