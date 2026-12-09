import { router } from 'expo-router';
import { CategoryManager } from '@/components/CategoryManager';

export default function OnboardingCategories() {
  return <CategoryManager onboarding onNext={() => router.replace('/onboarding')} />;
}
