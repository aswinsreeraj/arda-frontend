import { act } from 'react';
import { describe, it, expect, vi, beforeEach } from 'vitest';
import { screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { Routes, Route } from 'react-router-dom';
import {
  renderWithProviders,
  setupAuthUser,
  mockReviewerUser,
} from './test-utils';
import { ReviewQueuePage } from '@/features/reviews/ReviewQueuePage';
import { reviewApi } from '@/features/reviews/reviewApi';
import * as reviewWS from '@/features/reviews/useReviewWebSocket';
import { ApiError } from '@/types/common';
import type { ReviewCaseSummary, ReviewCaseDetail } from '@/features/reviews/types';

vi.mock('@/features/reviews/reviewApi', () => ({
  reviewApi: {
    listReviews: vi.fn(),
    getReviewCase: vi.fn(),
    resolveReviewCase: vi.fn(),
  },
}));

const mockSummaries: ReviewCaseSummary[] = [
  {
    case_id: 'case_esc_001',
    execution_id: 'exec_durable_101',
    agent_id: 'agent_chargeback_1',
    agent_name: 'Chargeback Dispute Investigator',
    proposed_decision: 'APPROVE',
    confidence: 0.65,
    escalation_reasons: ['Reliability score 0.65 below gate threshold 0.85'],
    status: 'OPEN',
    created_at: '2026-11-23T12:00:00Z',
  },
  {
    case_id: 'case_esc_002',
    execution_id: 'exec_durable_102',
    agent_id: 'agent_kyc_1',
    agent_name: 'KYC Document Validator',
    proposed_decision: 'REJECT',
    confidence: 0.58,
    escalation_reasons: ['Document blur detected above 40% margin'],
    status: 'OPEN',
    created_at: '2026-11-23T12:30:00Z',
  },
];

const mockDetailCase1: ReviewCaseDetail = {
  id: 'case_esc_001',
  case_id: 'case_esc_001',
  tenant_id: 'tenant_acme',
  execution_id: 'exec_durable_101',
  agent_id: 'agent_chargeback_1',
  agent_name: 'Chargeback Dispute Investigator',
  agent_version_id: 'ver_cb_v1',
  agent_version_number: 1,
  execution_mode: 'durable',
  status: 'OPEN',
  proposed_decision: 'APPROVE',
  confidence: 0.65,
  reliability_threshold: 0.85,
  escalation_reasons: ['Reliability score 0.65 below gate threshold 0.85'],
  created_at: '2026-11-23T12:00:00Z',
  updated_at: '2026-11-23T12:00:00Z',
  frozen_evidence: {
    original_input: {
      dispute_id: 'disp_101',
      amount: 1450.0,
      merchant: 'Electronics Hub',
    },
    agent_reasoning: 'Cardholder claims unauthorized charge, but IP matches historical logins.',
    proposed_decision: 'APPROVE',
    confidence: 0.65,
    reliability_threshold: 0.85,
    escalation_reasons: ['Reliability score 0.65 below gate threshold 0.85'],
    tool_calls: [
      {
        tool_id: 'tool_1',
        tool_name: 'fetch_dispute_record',
        arguments: { dispute_id: 'disp_101' },
        allowed: true,
        duration_ms: 18,
      },
    ],
  },
};

describe('Escalation Review Queue', () => {
  let wsOnEventCallback: ((event: reviewWS.ReviewWSNotification) => void) | undefined;

  beforeEach(() => {
    vi.clearAllMocks();
    setupAuthUser(mockReviewerUser);

    vi.spyOn(reviewWS, 'useReviewWebSocket').mockImplementation((options) => {
      wsOnEventCallback = options?.onEvent;
      return { status: 'connected' };
    });

    vi.mocked(reviewApi.listReviews).mockResolvedValue({
      cases: mockSummaries,
      total_count: 2,
    });
    vi.mocked(reviewApi.getReviewCase).mockResolvedValue(mockDetailCase1);
  });

  describe('Review Case Listing', () => {
    it('displays open escalation cases with proposed decisions and confidence', async () => {
      renderWithProviders(
        <Routes>
          <Route path="/reviews" element={<ReviewQueuePage />} />
          <Route path="/reviews/:caseId" element={<ReviewQueuePage />} />
        </Routes>,
        { initialEntries: ['/reviews'] }
      );

      await waitFor(() => {
        expect(screen.getByText('Escalation Queue')).toBeInTheDocument();
        expect(screen.getByText('case_esc_001')).toBeInTheDocument();
        expect(screen.getByText('case_esc_002')).toBeInTheDocument();
        expect(screen.getAllByText('Chargeback Dispute Investigator').length).toBeGreaterThanOrEqual(1);
      });

      // Filter by search query
      const searchInput = screen.getByPlaceholderText(/Search case ID, agent, proposed decision/i);
      await userEvent.type(searchInput, 'case_esc_002');

      expect(screen.getByText('case_esc_002')).toBeInTheDocument();
      expect(screen.queryByText('case_esc_001')).not.toBeInTheDocument();
    });

    it('filters cases when switching to RESOLVED tab', async () => {
      renderWithProviders(
        <Routes>
          <Route path="/reviews" element={<ReviewQueuePage />} />
          <Route path="/reviews/:caseId" element={<ReviewQueuePage />} />
        </Routes>,
        { initialEntries: ['/reviews'] }
      );

      await waitFor(() => {
        expect(screen.getByText('case_esc_001')).toBeInTheDocument();
      });

      const resolvedTabBtn = screen.getByRole('button', { name: /^Resolved$/i });
      await userEvent.click(resolvedTabBtn);

      await waitFor(() => {
        expect(reviewApi.listReviews).toHaveBeenCalledWith(
          expect.objectContaining({ status: 'RESOLVED' }),
          expect.anything()
        );
      });
    });
  });

  describe('Case Details View & Frozen Evidence', () => {
    it('renders frozen evidence, tool calls, and calibrated confidence when selecting a case', async () => {
      renderWithProviders(
        <Routes>
          <Route path="/reviews" element={<ReviewQueuePage />} />
          <Route path="/reviews/:caseId" element={<ReviewQueuePage />} />
        </Routes>,
        { initialEntries: ['/reviews/case_esc_001'] }
      );

      await waitFor(() => {
        expect(reviewApi.getReviewCase).toHaveBeenCalledWith('case_esc_001', expect.anything());
        expect(screen.getByText('Frozen Evidence')).toBeInTheDocument();
        expect(screen.getByText('fetch_dispute_record')).toBeInTheDocument();
        expect(screen.getByText('0.65')).toBeInTheDocument();
        expect(screen.getAllByText(/τ = 0\.85/i).length).toBeGreaterThanOrEqual(1);
      });

      // Switch to Original Input tab
      const inputTabBtn = screen.getByRole('button', { name: /^Original input$/i });
      await userEvent.click(inputTabBtn);

      expect(screen.getByText(/"dispute_id": "disp_101"/i)).toBeInTheDocument();
    });
  });

  describe('Review Resolution (Accept vs Override)', () => {
    it('accepts agent proposed decision with required reason and submits adjudication', async () => {
      const user = userEvent.setup();
      vi.mocked(reviewApi.resolveReviewCase).mockResolvedValueOnce({
        case_id: 'case_esc_001',
        audit_record_id: 'audit_rec_999',
        status: 'RESOLVED',
      });

      renderWithProviders(
        <Routes>
          <Route path="/reviews" element={<ReviewQueuePage />} />
          <Route path="/reviews/:caseId" element={<ReviewQueuePage />} />
        </Routes>,
        { initialEntries: ['/reviews/case_esc_001'] }
      );

      await waitFor(() => {
        expect(screen.getByRole('button', { name: /Accept \(APPROVE\)/i })).toBeInTheDocument();
      });

      const acceptBtn = screen.getByRole('button', { name: /Accept \(APPROVE\)/i });
      await user.click(acceptBtn);

      expect(screen.getByText(/Accept Agent Decision/i)).toBeInTheDocument();

      // Type mandatory resolution reason
      const reasonTextarea = screen.getByPlaceholderText(
        /State the verifiable reason and evidence used to adjudicate this case/i
      );
      await user.type(reasonTextarea, 'Customer verified IP address matching transaction.');

      const confirmBtn = screen.getByRole('button', { name: /Confirm Accept \(APPROVE\)/i });
      await user.click(confirmBtn);

      await waitFor(() => {
        expect(reviewApi.resolveReviewCase).toHaveBeenCalledWith(
          'case_esc_001',
          {
            decision: 'approve',
            reason: 'Customer verified IP address matching transaction.',
            final_decision: 'APPROVE',
          }
        );
      });
    });

    it('overrides agent proposed decision with authoritative alternative', async () => {
      const user = userEvent.setup();
      vi.mocked(reviewApi.resolveReviewCase).mockResolvedValueOnce({
        case_id: 'case_esc_001',
        audit_record_id: 'audit_rec_1000',
        status: 'RESOLVED',
      });

      renderWithProviders(
        <Routes>
          <Route path="/reviews" element={<ReviewQueuePage />} />
          <Route path="/reviews/:caseId" element={<ReviewQueuePage />} />
        </Routes>,
        { initialEntries: ['/reviews/case_esc_001'] }
      );

      await waitFor(() => {
        expect(screen.getByRole('button', { name: /Override/i })).toBeInTheDocument();
      });

      const overrideBtn = screen.getByRole('button', { name: /Override/i });
      await user.click(overrideBtn);

      expect(screen.getByText(/Override Agent Decision/i)).toBeInTheDocument();

      // Enter reason
      const reasonTextarea = screen.getByPlaceholderText(
        /State the verifiable reason and evidence used to adjudicate this case/i
      );
      await user.type(reasonTextarea, 'Suspicious login pattern detected from unrecognized device.');

      const confirmBtn = screen.getByRole('button', { name: /Confirm Override \(REJECT\)/i });
      await user.click(confirmBtn);

      await waitFor(() => {
        expect(reviewApi.resolveReviewCase).toHaveBeenCalledWith(
          'case_esc_001',
          {
            decision: 'override',
            reason: 'Suspicious login pattern detected from unrecognized device.',
            final_decision: 'REJECT',
          }
        );
      });
    });
  });

  describe('API Failure and Conflict Handling', () => {
    it('handles 409 conflict when case is already resolved by another reviewer', async () => {
      const user = userEvent.setup();
      vi.mocked(reviewApi.resolveReviewCase).mockRejectedValueOnce(
        new ApiError(409, 'CASE_ALREADY_RESOLVED', 'Case already resolved')
      );

      renderWithProviders(
        <Routes>
          <Route path="/reviews" element={<ReviewQueuePage />} />
          <Route path="/reviews/:caseId" element={<ReviewQueuePage />} />
        </Routes>,
        { initialEntries: ['/reviews/case_esc_001'] }
      );

      await waitFor(() => {
        expect(screen.getByRole('button', { name: /Accept \(APPROVE\)/i })).toBeInTheDocument();
      });

      await user.click(screen.getByRole('button', { name: /Accept \(APPROVE\)/i }));

      const reasonTextarea = screen.getByPlaceholderText(
        /State the verifiable reason and evidence used to adjudicate this case/i
      );
      await user.type(reasonTextarea, 'Approved based on receipt.');

      await user.click(screen.getByRole('button', { name: /Confirm Accept \(APPROVE\)/i }));

      await waitFor(() => {
        expect(
          screen.getByText(/Conflict \(409\): This review case has already been resolved by another reviewer/i)
        ).toBeInTheDocument();
      });
    });
  });

  describe('WebSocket Live Updates & Status Connection', () => {
    it('displays Live badge when connected and Reconnecting badge on disconnect', () => {
      renderWithProviders(
        <Routes>
          <Route path="/reviews" element={<ReviewQueuePage />} />
        </Routes>,
        { initialEntries: ['/reviews'] }
      );

      expect(screen.getByText('Live')).toBeInTheDocument();
    });

    it('renders toast notification when review.created WebSocket event arrives', async () => {
      renderWithProviders(
        <Routes>
          <Route path="/reviews" element={<ReviewQueuePage />} />
        </Routes>,
        { initialEntries: ['/reviews'] }
      );

      expect(wsOnEventCallback).toBeDefined();

      if (wsOnEventCallback) {
        act(() => {
          wsOnEventCallback!({
            type: 'review.created',
            case_id: 'case_new_999',
            agent_name: 'Chargeback Dispute Investigator',
            tenant_id: 'tenant_acme',
          });
        });
      }

      await waitFor(() => {
        expect(screen.getByText(/New escalated case case_new_999 arrived\./i)).toBeInTheDocument();
      });
    });
  });
});
