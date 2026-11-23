import React, { type ReactElement } from 'react';
import { render, type RenderOptions } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { useAuthStore } from '@/features/auth/authStore';
import type { AuthUser } from '@/features/auth/types';

export const mockAdminUser: AuthUser = {
  id: 'usr_admin_1',
  email: 'admin@acme.corp',
  full_name: 'Acme Admin',
  tenant_id: 'tenant_acme',
  tenant_name: 'Acme Corporation',
  role: 'company_admin',
};

export const mockReviewerUser: AuthUser = {
  id: 'usr_reviewer_1',
  email: 'reviewer@acme.corp',
  full_name: 'Case Reviewer',
  tenant_id: 'tenant_acme',
  tenant_name: 'Acme Corporation',
  role: 'reviewer',
};

export const mockDeveloperUser: AuthUser = {
  id: 'usr_dev_1',
  email: 'developer@acme.corp',
  full_name: 'Agent Engineer',
  tenant_id: 'tenant_acme',
  tenant_name: 'Acme Corporation',
  role: 'agent_developer',
};

export const mockSuperAdminUser: AuthUser = {
  id: 'usr_super_1',
  email: 'platform@arda.cloud',
  full_name: 'Platform Operator',
  tenant_id: 'tenant_system',
  tenant_name: 'Platform Infrastructure',
  role: 'super_admin',
};

export function setupAuthUser(user: AuthUser | null, token = 'mock-jwt-token') {
  if (user) {
    useAuthStore.getState().setAuth(token, user);
  } else {
    useAuthStore.getState().logout();
  }
}

export function createTestQueryClient() {
  return new QueryClient({
    defaultOptions: {
      queries: {
        retry: false,
        staleTime: Infinity,
      },
      mutations: {
        retry: false,
      },
    },
  });
}

interface ExtendedRenderOptions extends Omit<RenderOptions, 'wrapper'> {
  initialEntries?: string[];
  initialUser?: AuthUser | null;
  queryClient?: QueryClient;
}

export function renderWithProviders(
  ui: ReactElement,
  {
    initialEntries = ['/'],
    initialUser,
    queryClient = createTestQueryClient(),
    ...renderOptions
  }: ExtendedRenderOptions = {}
) {
  if (initialUser !== undefined) {
    setupAuthUser(initialUser);
  }

  function Wrapper({ children }: { children: React.ReactNode }) {
    return (
      <QueryClientProvider client={queryClient}>
        <MemoryRouter initialEntries={initialEntries}>
          {children}
        </MemoryRouter>
      </QueryClientProvider>
    );
  }

  return {
    ...render(ui, { wrapper: Wrapper, ...renderOptions }),
    queryClient,
  };
}
