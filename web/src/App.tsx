import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { PatientsPage } from '@/pages/PatientsPage';

const queryClient = new QueryClient({ defaultOptions: { queries: { staleTime: 10_000 } } });

export function App() {
  return (
    <QueryClientProvider client={queryClient}>
      <PatientsPage />
    </QueryClientProvider>
  );
}
