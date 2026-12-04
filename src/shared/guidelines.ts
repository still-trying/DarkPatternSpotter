import type { GuidelineCategory } from './types';

// Names follow the specified patterns in the CCPA's 2023 guidelines. Verify wording against Annexure 1.
export const CATEGORY_LABEL: Record<GuidelineCategory, string> = {
  false_urgency: 'False urgency',
  basket_sneaking: 'Basket sneaking',
  confirm_shaming: 'Confirm shaming',
  interface_interference: 'Interface interference',
  trick_question: 'Trick question',
};
