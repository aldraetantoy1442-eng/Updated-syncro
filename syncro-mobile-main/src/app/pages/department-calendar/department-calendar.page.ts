import { Component } from '@angular/core';
import { SupabaseService } from '../../services/supabase';

interface DepartmentScheduleSubmission {
  id: string | number;
  original_caption: string | null;
  enhanced_caption: string | null;
  status: string | null;
  workflow_status: string | null;
  desired_post_at: string | null;
}

interface DepartmentScheduleOrganization {
  profile_name: string | null;
  name: string | null;
  username: string | null;
  submissions: DepartmentScheduleSubmission[];
}

interface ScheduledPost extends DepartmentScheduleSubmission {
  organizationName: string;
  scheduledAt: Date;
}

interface CalendarDay {
  date: Date;
  key: string;
  inCurrentMonth: boolean;
  isToday: boolean;
  isSelected: boolean;
  eventCount: number;
}

@Component({
  selector: 'app-department-calendar',
  templateUrl: './department-calendar.page.html',
  styleUrls: ['./department-calendar.page.scss'],
  standalone: false
})
export class DepartmentCalendarPage {
  readonly weekdays = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'];

  calendarMonth = new Date(new Date().getFullYear(), new Date().getMonth(), 1);
  selectedDate = new Date();
  calendarDays: CalendarDay[] = [];
  loading = false;
  error = '';

  private postsByDate = new Map<string, ScheduledPost[]>();

  constructor(private supabaseService: SupabaseService) {
    this.rebuildCalendar();
  }

  ionViewWillEnter(): void {
    this.loadSchedule();
  }

  get monthLabel(): string {
    return this.calendarMonth.toLocaleDateString(undefined, {
      month: 'long',
      year: 'numeric'
    });
  }

  get selectedDayPosts(): ScheduledPost[] {
    return this.postsByDate.get(this.dateKey(this.selectedDate)) || [];
  }

  async loadSchedule(): Promise<void> {
    this.loading = true;
    this.error = '';

    try {
      const { data, error } = await this.supabaseService.getDepartmentOrganizations();
      if (error) {
        console.error('Could not load the department schedule:', error);
        this.error = error.message || 'Could not load the schedule. Please try again.';
        this.postsByDate.clear();
        return;
      }

      const organizations = (data || []) as DepartmentScheduleOrganization[];
      const postsByDate = new Map<string, ScheduledPost[]>();

      for (const organization of organizations) {
        const organizationName =
          organization.profile_name || organization.name || organization.username || 'Organization';

        for (const submission of organization.submissions || []) {
          if (!submission.desired_post_at) continue;

          const scheduledAt = new Date(submission.desired_post_at);
          if (Number.isNaN(scheduledAt.getTime())) continue;

          const key = this.dateKey(scheduledAt);
          const posts = postsByDate.get(key) || [];
          posts.push({ ...submission, organizationName, scheduledAt });
          postsByDate.set(key, posts);
        }
      }

      for (const posts of postsByDate.values()) {
        posts.sort((first, second) => first.scheduledAt.getTime() - second.scheduledAt.getTime());
      }

      this.postsByDate = postsByDate;
      this.rebuildCalendar();
    } catch (error) {
      console.error('Unexpected error loading the department schedule:', error);
      this.error = 'Could not load the schedule. Please try again.';
      this.postsByDate.clear();
    } finally {
      this.loading = false;
      this.rebuildCalendar();
    }
  }

  changeMonth(offset: number): void {
    this.calendarMonth = new Date(
      this.calendarMonth.getFullYear(),
      this.calendarMonth.getMonth() + offset,
      1
    );
    this.selectedDate = new Date(this.calendarMonth);
    this.rebuildCalendar();
  }

  selectDate(date: Date): void {
    this.selectedDate = new Date(date.getFullYear(), date.getMonth(), date.getDate());
    this.rebuildCalendar();
  }

  dayLabel(day: CalendarDay): string {
    const dateLabel = day.date.toLocaleDateString(undefined, {
      weekday: 'long',
      month: 'long',
      day: 'numeric',
      year: 'numeric'
    });
    const eventLabel = day.eventCount === 1
      ? '1 scheduled post'
      : `${day.eventCount} scheduled posts`;
    return day.eventCount ? `${dateLabel}, ${eventLabel}` : dateLabel;
  }

  postStatusLabel(post: ScheduledPost): string {
    const status = String(post.workflow_status || post.status || 'scheduled').toLowerCase();
    const labels: Record<string, string> = {
      submitted: 'Under review',
      in_review: 'Under review',
      under_peer_review: 'Under review',
      revision_requested: 'Needs revision',
      dept_approved: 'Approved',
      approved: 'Approved',
      completed: 'Approved',
      posted: 'Posted',
      rejected: 'Rejected',
      pending: 'Pending'
    };
    return labels[status] || status.replace(/_/g, ' ');
  }

  postStatusColor(post: ScheduledPost): string {
    const status = String(post.workflow_status || post.status || '').toLowerCase();
    if (['approved', 'dept_approved', 'completed'].includes(status)) return 'success';
    if (status === 'posted') return 'secondary';
    if (status === 'rejected') return 'danger';
    if (status === 'revision_requested' || status === 'pending') return 'warning';
    return 'primary';
  }

  trackPost(index: number, post: ScheduledPost): string {
    return `${post.id}-${index}`;
  }

  private rebuildCalendar(): void {
    const year = this.calendarMonth.getFullYear();
    const month = this.calendarMonth.getMonth();
    const firstOfMonth = new Date(year, month, 1);
    const start = new Date(year, month, 1 - firstOfMonth.getDay());
    const dayCount = Math.ceil((firstOfMonth.getDay() + new Date(year, month + 1, 0).getDate()) / 7) * 7;
    const todayKey = this.dateKey(new Date());
    const selectedKey = this.dateKey(this.selectedDate);

    this.calendarDays = Array.from({ length: dayCount }, (_, index) => {
      const date = new Date(start.getFullYear(), start.getMonth(), start.getDate() + index);
      const key = this.dateKey(date);
      return {
        date,
        key,
        inCurrentMonth: date.getMonth() === month,
        isToday: key === todayKey,
        isSelected: key === selectedKey,
        eventCount: this.postsByDate.get(key)?.length || 0
      };
    });
  }

  private dateKey(date: Date): string {
    const year = date.getFullYear();
    const month = String(date.getMonth() + 1).padStart(2, '0');
    const day = String(date.getDate()).padStart(2, '0');
    return `${year}-${month}-${day}`;
  }
}
