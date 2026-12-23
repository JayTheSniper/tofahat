import { AdminPanel } from '@/components/admin-panel';
import { KycReviewQueue } from '@/components/kyc-review-queue';
import { ProviderDashboard } from '@/components/provider-dashboard';
import { AccountForm } from '@/components/account-form';
export default function Page(){return <main><AccountForm mode="admin" /><AdminPanel /><KycReviewQueue /><ProviderDashboard /></main>;}
