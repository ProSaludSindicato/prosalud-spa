import { useQuery } from '@tanstack/react-query';
import { useAuth } from '@/context/AuthContext';
import { habilitationPublicApi } from '@/services/habilitationApi';

/**
 * Indica si el servicio de documentos de habilitación está disponible para quien navega.
 * En modo de prueba solo lo está para usuarios internos con sesión en el panel.
 */
export const useHabilitationAvailability = () => {
  const { user, loading: authLoading } = useAuth();

  const { data, isLoading } = useQuery({
    queryKey: ['habilitation-availability', user?.id ?? null],
    queryFn: () => habilitationPublicApi.getAvailability(),
    enabled: !authLoading,
    staleTime: 5 * 60 * 1000,
    retry: 1,
  });

  return {
    isLoading: authLoading || isLoading,
    isAvailable: data?.available === true,
    isTestMode: data?.test_mode === true,
  };
};
