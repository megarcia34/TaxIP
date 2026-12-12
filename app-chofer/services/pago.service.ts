import api from './api';

export interface CobroDirectoResponse {
  preference_id: string;
  qr_data: string; 
  init_point: string;
  sandbox_init_point: string;
  external_reference: string;
  propietario_id: string;
  mp_user_id: number;
  excluded_payment_types: string[];
  monto: string;
  moneda: string;
}

export const pagoService = {
  generarCobro: async (data: { viaje_id: string; monto: number; titulo: string; propietario_id: string; }): Promise<CobroDirectoResponse> => {
    const response = await api.post('/api/pagos/mp/cobro-directo', data);
    return response.data;
  },
};