import { useSuperAdminAdventCalendarControllerGetCalendar } from '@/shared/api';

export function useAdventCalendarManagement() {
  const { data, isLoading, isError } =
    useSuperAdminAdventCalendarControllerGetCalendar();

  return {
    calendar: data,
    isLoading,
    isError,
  };
}
