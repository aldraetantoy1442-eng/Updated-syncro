import { Component, OnInit } from '@angular/core';
import { Router } from '@angular/router';
import { LoadingController } from '@ionic/angular';
import { SupabaseService } from '../../services/supabase';



@Component({
  selector: 'app-signup',
  templateUrl: './signup.page.html',
  styleUrls: ['./signup.page.scss'],
  standalone: false
})
export class SignupPage implements OnInit {

  organizationName = '';
  username = '';
  email = '';
  password = '';
  confirmPassword = '';
  proofFile: File | null = null;
  proofFileContentType = '';
  proofError = '';
  departmentId: number | null = null;
  departments: Array<{ id: number; name: string }> = [];
  departmentsError = '';
  formError = '';
  passwordError = '';
  confirmPasswordError = '';
  showPasswordRequirements = false;
  isSubmitting = false;
  private readonly proofMimeTypesByExtension: Record<string, string> = {
    jpg: 'image/jpeg',
    jpeg: 'image/jpeg',
    png: 'image/png',
    webp: 'image/webp'
  };
  private readonly departmentLabels = new Map([
    ['school of computer studies', 'School of Computer Studies'],
    ['school of law', 'School of Law'],
    ['school of art and sciences', 'School of Art and Sciences'],
    ['school of arts and sciences', 'School of Art and Sciences'],
    ['school of commerce', 'School of Commerce']
  ]);

  constructor(
    private router: Router,
    private loadingCtrl: LoadingController,
    private supabaseService: SupabaseService
  ) {}

  ngOnInit() {
    this.loadDepartments();
  }

  async loadDepartments() {
    const { data, error } = await this.supabaseService.supabase
      .from('departments')
      .select('id, department_name')
      .order('department_name');

    if (error) {
      this.departmentsError = 'Could not load departments. Please try again later.';
      return;
    }

    const seenLabels = new Set<string>();
    this.departments = (data || []).reduce((options: Array<{ id: number; name: string }>, department: any) => {
      const key = String(department.department_name || '').trim().toLowerCase();
      const name = this.departmentLabels.get(key);
      if (name && !seenLabels.has(name)) {
        options.push({ id: department.id, name });
        seenLabels.add(name);
      }
      return options;
    }, []);
    const preferredOrder = [
      'School of Computer Studies',
      'School of Law',
      'School of Art and Sciences',
      'School of Commerce'
    ];
    this.departments.sort((a, b) => preferredOrder.indexOf(a.name) - preferredOrder.indexOf(b.name));
    this.departmentsError = this.departments.length ? '' : 'No departments are available yet.';
  }

  selectProofFile(event: Event) {
    const input = event.target as HTMLInputElement;
    const file = input.files?.[0] || null;
    if (!file) {
      this.proofFile = null;
      this.proofFileContentType = '';
      this.proofError = '';
      return;
    }

    const allowedMimeTypes = Object.values(this.proofMimeTypesByExtension);
    const extension = file.name.split('.').pop()?.toLowerCase() || '';
    const contentType = allowedMimeTypes.includes(file.type)
      ? file.type
      : (!file.type || file.type === 'application/octet-stream')
        ? this.proofMimeTypesByExtension[extension] || ''
        : '';

    if (!contentType) {
      this.proofFile = null;
      this.proofFileContentType = '';
      this.proofError = 'Choose a JPG, PNG, or WebP image.';
      input.value = '';
      return;
    }

    if (file.size === 0 || file.size > 5 * 1024 * 1024) {
      this.proofFile = null;
      this.proofFileContentType = '';
      this.proofError = 'The proof document must be non-empty and 5 MB or smaller.';
      input.value = '';
      return;
    }

    this.proofFile = file;
    this.proofFileContentType = contentType;
    this.proofError = '';
  }

  async register() {
    this.formError = '';
    this.passwordError = '';
    this.confirmPasswordError = '';
    this.proofError = '';
    const proofFile = this.proofFile;
    const proofFileContentType = this.proofFileContentType;

    if (this.departments.length === 0) {
      this.departmentsError = 'No schools or departments are available yet. Please contact an administrator.';
      return;
    }

    if (!this.organizationName.trim() || !this.username.trim() || !this.email.trim() || !this.password || !this.confirmPassword || this.departmentId === null || !proofFile) {
      this.formError = 'Please complete all required fields.';
      return;
    }

    if (this.password.length < 6) {
      this.passwordError = 'Password must be at least 6 characters.';
      return;
    }

    if (this.password !== this.confirmPassword) {
      this.confirmPasswordError = 'Passwords do not match.';
      return;
    }

    this.isSubmitting = true;
    const loading = await this.loadingCtrl.create({
      message: 'Submitting account request...'
    });

    await loading.present();

    try {
      const { path, token, error: prepareError } = await this.supabaseService.createAccountProofUpload(
        proofFileContentType,
        proofFile.size
      );
      if (prepareError || !path || !token) {
        console.error('Could not prepare account proof upload:', prepareError);
        this.proofError = prepareError?.message === 'unknown_action'
          ? 'Account proof uploads are not enabled yet. The administrator must update the account service before you can submit.'
          : 'Could not prepare the proof upload. Please try again.';
        return;
      }

      const { error: uploadError } = await this.supabaseService.uploadAccountProof(
        proofFile,
        path,
        token,
        proofFileContentType
      );
      if (uploadError) {
        console.error('Could not upload account proof:', uploadError);
        this.proofError = 'Could not upload the proof document. Please try again.';
        return;
      }

      const res: any = await this.supabaseService.signUpWithUsersTable({
        name: this.organizationName,
        username: this.username,
        email: this.email,
        password: this.password,
        departmentId: this.departmentId as number,
        proofDocumentPath: path
      });

      const error = res?.error ?? null;

      if (error) {
        this.formError = this.signupErrorMessage(error.message || String(error));
        return;
      }

      try { localStorage.setItem('accountRequestSubmitted', 'true'); } catch (e) {}
      this.router.navigateByUrl('/login', { replaceUrl: true });

    } catch (error: any) {
      this.formError = this.signupErrorMessage(error?.message || 'Something went wrong. Please try again.');
    } finally {
      await loading.dismiss().catch(() => {});
      this.isSubmitting = false;
    }
  }

  private signupErrorMessage(error: string) {
    if (error.includes('email_or_username_exists')) return 'That email or username is already registered.';
    if (error.includes('invalid_username')) return 'Use 3 to 30 characters: letters, numbers, periods, underscores, or hyphens.';
    if (error.includes('invalid_email')) return 'Enter a valid email address.';
    if (error.includes('password_too_short')) return 'Password must be at least 6 characters.';
    if (error.includes('invalid_department')) return 'Select a valid school or department.';
    if (error.includes('proof_document')) return 'Upload a valid proof of school affiliation.';
    if (error.includes('account service') || error.includes('Failed to fetch')) {
      return 'Account requests are temporarily unavailable. Please try again later.';
    }
    return 'Could not submit your account request. Please check the fields and try again.';
  }
}