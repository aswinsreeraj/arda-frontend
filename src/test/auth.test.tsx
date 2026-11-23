import { act } from 'react';
import { describe, it, expect, vi, beforeEach } from 'vitest';
import { screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { Routes, Route } from 'react-router-dom';
import {
  renderWithProviders,
  setupAuthUser,
  mockAdminUser,
  mockReviewerUser,
  mockDeveloperUser,
  mockSuperAdminUser,
} from './test-utils';
import { ProtectedRoute, RoleGuard } from '@/app/router/guards';
import { TopNav } from '@/components/shared/TopNav';
import { LoginForm } from '@/features/auth/LoginForm';
import { authApi } from '@/features/auth/authApi';
import { useAuthStore } from '@/features/auth/authStore';
import { ApiError } from '@/types/common';

vi.mock('@/features/auth/authApi', () => ({
  authApi: {
    login: vi.fn(),
  },
}));

vi.mock('@/features/reviews/reviewApi', () => ({
  reviewApi: {
    listReviews: vi.fn().mockResolvedValue({ cases: [], total_count: 3 }),
  },
}));

describe('Authentication and Authorization UI', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    setupAuthUser(null);
  });

  describe('Unauthenticated and Authenticated States', () => {
    it('redirects unauthenticated user away from protected routes to /login', () => {
      renderWithProviders(
        <Routes>
          <Route path="/login" element={<div>Login Page Form</div>} />
          <Route
            path="/reviews"
            element={
              <ProtectedRoute>
                <div>Protected Reviews Content</div>
              </ProtectedRoute>
            }
          />
        </Routes>,
        { initialEntries: ['/reviews'], initialUser: null }
      );

      expect(screen.getByText('Login Page Form')).toBeInTheDocument();
      expect(screen.queryByText('Protected Reviews Content')).not.toBeInTheDocument();
    });

    it('renders protected content when user is authenticated', () => {
      renderWithProviders(
        <Routes>
          <Route path="/login" element={<div>Login Page Form</div>} />
          <Route
            path="/reviews"
            element={
              <ProtectedRoute>
                <div>Protected Reviews Content</div>
              </ProtectedRoute>
            }
          />
        </Routes>,
        { initialEntries: ['/reviews'], initialUser: mockReviewerUser }
      );

      expect(screen.getByText('Protected Reviews Content')).toBeInTheDocument();
      expect(screen.queryByText('Login Page Form')).not.toBeInTheDocument();
    });
  });

  describe('Role-Based Navigation in TopNav', () => {
    it('displays navigation items for company_admin (Org, Review Queue, Agents, Runs, Audit)', async () => {
      renderWithProviders(<TopNav />, { initialUser: mockAdminUser });

      expect(screen.getByRole('link', { name: /Organization/i })).toBeInTheDocument();
      expect(screen.getByRole('link', { name: /Review queue/i })).toBeInTheDocument();
      expect(screen.getByRole('link', { name: /Agents/i })).toBeInTheDocument();
      expect(screen.getByRole('link', { name: /Runs/i })).toBeInTheDocument();
      expect(screen.getByRole('link', { name: /Audit trail/i })).toBeInTheDocument();

      // Platform is super_admin only
      expect(screen.queryByRole('link', { name: /Platform/i })).not.toBeInTheDocument();
    });

    it('displays navigation items for reviewer (Review queue, Runs, Audit) and hides Admin/Agents', () => {
      renderWithProviders(<TopNav />, { initialUser: mockReviewerUser });

      expect(screen.getByRole('link', { name: /Review queue/i })).toBeInTheDocument();
      expect(screen.getByRole('link', { name: /Runs/i })).toBeInTheDocument();
      expect(screen.getByRole('link', { name: /Audit trail/i })).toBeInTheDocument();

      expect(screen.queryByRole('link', { name: /Organization/i })).not.toBeInTheDocument();
      expect(screen.queryByRole('link', { name: /Agents/i })).not.toBeInTheDocument();
      expect(screen.queryByRole('link', { name: /Platform/i })).not.toBeInTheDocument();
    });

    it('displays navigation items for agent_developer (Agents, Runs, Audit) and hides Org/Review Queue', () => {
      renderWithProviders(<TopNav />, { initialUser: mockDeveloperUser });

      expect(screen.getByRole('link', { name: /Agents/i })).toBeInTheDocument();
      expect(screen.getByRole('link', { name: /Runs/i })).toBeInTheDocument();
      expect(screen.getByRole('link', { name: /Audit trail/i })).toBeInTheDocument();

      expect(screen.queryByRole('link', { name: /Organization/i })).not.toBeInTheDocument();
      expect(screen.queryByRole('link', { name: /Review queue/i })).not.toBeInTheDocument();
      expect(screen.queryByRole('link', { name: /Platform/i })).not.toBeInTheDocument();
    });

    it('displays Platform navigation link for super_admin', () => {
      renderWithProviders(<TopNav />, { initialUser: mockSuperAdminUser });

      expect(screen.getByRole('link', { name: /Platform/i })).toBeInTheDocument();
    });
  });

  describe('Unauthorized Page Access (Role Guards)', () => {
    it('blocks reviewer from accessing /agents and renders 403 Forbidden page', () => {
      renderWithProviders(
        <Routes>
          <Route
            path="/agents"
            element={
              <RoleGuard allowedRoles={['agent_developer', 'company_admin']}>
                <div>Secret Agent Console</div>
              </RoleGuard>
            }
          />
        </Routes>,
        { initialEntries: ['/agents'], initialUser: mockReviewerUser }
      );

      expect(screen.queryByText('Secret Agent Console')).not.toBeInTheDocument();
      expect(screen.getByText('403')).toBeInTheDocument();
      expect(screen.getByText(/Access Restricted/i)).toBeInTheDocument();
    });

    it('blocks agent_developer from accessing /reviews and renders 403 Forbidden page', () => {
      renderWithProviders(
        <Routes>
          <Route
            path="/reviews"
            element={
              <RoleGuard allowedRoles={['reviewer', 'company_admin']}>
                <div>Secret Review Queue</div>
              </RoleGuard>
            }
          />
        </Routes>,
        { initialEntries: ['/reviews'], initialUser: mockDeveloperUser }
      );

      expect(screen.queryByText('Secret Review Queue')).not.toBeInTheDocument();
      expect(screen.getByText('403')).toBeInTheDocument();
    });

    it('blocks company_admin from accessing /platform (super_admin only)', () => {
      renderWithProviders(
        <Routes>
          <Route
            path="/platform"
            element={
              <RoleGuard allowedRoles={['super_admin']}>
                <div>Platform Administration</div>
              </RoleGuard>
            }
          />
        </Routes>,
        { initialEntries: ['/platform'], initialUser: mockAdminUser }
      );

      expect(screen.queryByText('Platform Administration')).not.toBeInTheDocument();
      expect(screen.getByText('403')).toBeInTheDocument();
    });
  });

  describe('Tenant-Specific UI Context', () => {
    it('renders current tenant name in top navigation and allows tenant workspace switching', async () => {
      renderWithProviders(<TopNav />, { initialUser: mockAdminUser });

      expect(screen.getByText('Acme Corporation')).toBeInTheDocument();

      // Update tenant
      act(() => {
        useAuthStore.getState().setTenant('tenant_beta', 'Beta Operations');
      });

      await waitFor(() => {
        expect(screen.getByText('Beta Operations')).toBeInTheDocument();
      });
      expect(localStorage.getItem('arda_tenant_id')).toBe('tenant_beta');
    });
  });

  describe('Authentication Failure and Error Handling', () => {
    it('handles successful login and stores token and tenant', async () => {
      const user = userEvent.setup();
      const mockLoginResponse = {
        access_token: 'valid-jwt-token-xyz',
        token_type: 'Bearer',
        expires_in: 3600,
        active_tenant_id: 'tenant_acme',
        role: 'reviewer' as const,
        user: {
          id: 'usr_123',
          email: 'reviewer@acme.corp',
          display_name: 'Test Reviewer',
          status: 'ACTIVE',
          is_super_admin: false,
          created_at: new Date().toISOString(),
        },
      };

      vi.mocked(authApi.login).mockResolvedValueOnce(mockLoginResponse);
      const onSuccess = vi.fn();

      renderWithProviders(
        <LoginForm onSwitchToRegister={vi.fn()} onSuccess={onSuccess} />
      );

      const emailInput = screen.getByPlaceholderText('reviewer@organization.com');
      const passwordInput = screen.getByPlaceholderText('••••••••••••');
      const submitBtn = screen.getByRole('button', { name: /^Sign in$/i });

      await user.type(emailInput, 'reviewer@acme.corp');
      await user.type(passwordInput, 'ValidPassword123!');
      await user.click(submitBtn);

      await waitFor(() => {
        expect(authApi.login).toHaveBeenCalledWith({
          email: 'reviewer@acme.corp',
          password: 'ValidPassword123!',
        });
        expect(onSuccess).toHaveBeenCalledWith('reviewer');
      });

      expect(useAuthStore.getState().isAuthenticated).toBe(true);
      expect(useAuthStore.getState().token).toBe('valid-jwt-token-xyz');
      expect(useAuthStore.getState().user?.tenant_id).toBe('tenant_acme');
    });

    it('displays error alert when login fails with invalid credentials', async () => {
      const user = userEvent.setup();
      vi.mocked(authApi.login).mockRejectedValueOnce(
        new ApiError(401, 'INVALID_CREDENTIALS', 'Invalid email or password')
      );

      renderWithProviders(
        <LoginForm onSwitchToRegister={vi.fn()} onSuccess={vi.fn()} />
      );

      const emailInput = screen.getByPlaceholderText('reviewer@organization.com');
      const passwordInput = screen.getByPlaceholderText('••••••••••••');
      const submitBtn = screen.getByRole('button', { name: /^Sign in$/i });

      await user.type(emailInput, 'wrong@acme.corp');
      await user.type(passwordInput, 'WrongPassword');
      await user.click(submitBtn);

      await waitFor(() => {
        expect(screen.getByText('Invalid email or password')).toBeInTheDocument();
      });

      expect(useAuthStore.getState().isAuthenticated).toBe(false);
    });

    it('displays verification error when email is not verified', async () => {
      const user = userEvent.setup();
      vi.mocked(authApi.login).mockRejectedValueOnce(
        new ApiError(403, 'EMAIL_NOT_VERIFIED', 'Email has not been verified yet')
      );

      renderWithProviders(
        <LoginForm onSwitchToRegister={vi.fn()} onSuccess={vi.fn()} />
      );

      const emailInput = screen.getByPlaceholderText('reviewer@organization.com');
      const passwordInput = screen.getByPlaceholderText('••••••••••••');
      const submitBtn = screen.getByRole('button', { name: /^Sign in$/i });

      await user.type(emailInput, 'unverified@acme.corp');
      await user.type(passwordInput, 'SomePassword123!');
      await user.click(submitBtn);

      await waitFor(() => {
        expect(screen.getByText(/Verification required/i)).toBeInTheDocument();
        expect(screen.getByText(/Enter verification code/i)).toBeInTheDocument();
      });
    });

    it('logout clears authentication state and storage keys', () => {
      setupAuthUser(mockAdminUser, 'test-token');
      expect(useAuthStore.getState().isAuthenticated).toBe(true);

      useAuthStore.getState().logout();

      expect(useAuthStore.getState().isAuthenticated).toBe(false);
      expect(useAuthStore.getState().token).toBeNull();
      expect(useAuthStore.getState().user).toBeNull();
      expect(localStorage.getItem('arda_auth_token')).toBeNull();
      expect(localStorage.getItem('arda_tenant_id')).toBeNull();
    });
  });
});
