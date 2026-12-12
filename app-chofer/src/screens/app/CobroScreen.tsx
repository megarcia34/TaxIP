import { useState } from 'react';
import {
  View,
  Text,
  StyleSheet,
  TouchableOpacity,
  ActivityIndicator,
  Alert,
} from 'react-native';
import { useRoute, useNavigation } from '@react-navigation/native';
import { LinearGradient } from 'expo-linear-gradient';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import QRCode from 'react-native-qrcode-svg'; // <--- IMPORTAMOS EL QR
import { COLORS } from '@/constants/colors';
import { pagoService } from '@/services/pago.service';
import { ScreenHeader } from '@/components/common/ScreenHeader';
import { formatearMoneda } from '@/utils/formato';

export default function CobroScreen() {
  const route = useRoute<any>();
  const navigation = useNavigation<any>();
  const insets = useSafeAreaInsets();

  const { viajeId, monto, propietarioId } = route.params || {};

  const [loading, setLoading] = useState(false);
  const [qrData, setQrData] = useState<string | null>(null);

  const handleGenerarCobro = async () => {
    setLoading(true);
    try {
      const response = await pagoService.generarCobro({
        viaje_id: viajeId,
        monto: monto,
        titulo: `Viaje TaxIP #${viajeId?.slice(0, 6)}`,
        propietario_id: propietarioId,
      });
      
      // Guardamos el qr_data que devuelve el backend
      setQrData(response.qr_data);
    } catch (e: any) {
      Alert.alert(
        'Error al generar cobro',
        e?.response?.data?.detail || e?.message || 'No se pudo generar el QR'
      );
    } finally {
      setLoading(false);
    }
  };

  return (
    <LinearGradient
      colors={[COLORS.backgroundDark, COLORS.backgroundMedium]}
      style={styles.container}
      start={{ x: 0, y: 0 }}
      end={{ x: 0, y: 1 }}
    >
      <View style={[styles.content, { paddingTop: insets.top + 8 }]}>
        <ScreenHeader
          titulo="COBRAR VIAJE"
          textoIzquierda="← ATRÁS"
          onIzquierda={() => navigation.goBack()}
          conSafeArea={false}
        />

        <View style={styles.montoContainer}>
          <Text style={styles.montoLabel}>TOTAL A COBRAR</Text>
          <Text style={styles.montoValor}>{formatearMoneda(monto || 0)}</Text>
        </View>

        {!qrData ? (
          <View style={styles.actionContainer}>
            <Text style={styles.helperText}>
              Generá el código QR para que el pasajero lo escanee con Mercado Pago.
            </Text>
            <TouchableOpacity
              style={styles.botonPrincipal}
              onPress={handleGenerarCobro}
              disabled={loading}
            >
              {loading ? (
                <ActivityIndicator color={COLORS.textPrimary} />
              ) : (
                <Text style={styles.botonPrincipalTexto}>GENERAR QR DE PAGO</Text>
              )}
            </TouchableOpacity>
          </View>
        ) : (
          <View style={styles.actionContainer}>
            <Text style={styles.successText}>¡QR generado!</Text>
            <Text style={styles.helperText}>
              Pedile al pasajero que lo escanee desde su app de Mercado Pago.
            </Text>
            
            {/* DIBUJAMOS EL QR */}
            <View style={styles.qrContainer}>
              <QRCode
                value={qrData}
                size={250}
                color="black"
                backgroundColor="white"
              />
            </View>

            <TouchableOpacity 
              style={styles.botonSecundario} 
              onPress={() => navigation.replace('Home')}
            >
              <Text style={styles.botonSecundarioTexto}>VOLVER AL HOME</Text>
            </TouchableOpacity>
          </View>
        )}
      </View>
    </LinearGradient>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1 },
  content: {
    flex: 1,
    paddingHorizontal: 20,
  },
  montoContainer: {
    alignItems: 'center',
    marginVertical: 20,
    backgroundColor: 'rgba(255, 255, 255, 0.05)',
    padding: 24,
    borderRadius: 16,
    borderWidth: 1,
    borderColor: 'rgba(255, 255, 255, 0.1)',
  },
  montoLabel: {
    color: COLORS.textPrimary,
    fontSize: 12,
    letterSpacing: 2,
    opacity: 0.7,
    marginBottom: 8,
  },
  montoValor: {
    color: COLORS.primary,
    fontSize: 42,
    fontWeight: 'bold',
  },
  actionContainer: {
    flex: 1,
    justifyContent: 'center',
    alignItems: 'center',
  },
  helperText: {
    color: COLORS.textPrimary,
    fontSize: 14,
    opacity: 0.7,
    textAlign: 'center',
    marginBottom: 24,
    lineHeight: 20,
  },
  successText: {
    color: COLORS.success,
    fontSize: 18,
    fontWeight: 'bold',
    marginBottom: 8,
  },
  qrContainer: {
    backgroundColor: 'white',
    padding: 20,
    borderRadius: 16,
    marginBottom: 24,
    elevation: 5,
  },
  botonPrincipal: {
    backgroundColor: COLORS.success,
    paddingVertical: 16,
    borderRadius: 12,
    width: '100%',
    alignItems: 'center',
    justifyContent: 'center',
    minHeight: 54,
  },
  botonPrincipalTexto: {
    color: COLORS.textPrimary,
    fontSize: 15,
    fontWeight: 'bold',
    letterSpacing: 1.5,
  },
  botonSecundario: {
    paddingVertical: 14,
    borderRadius: 12,
    width: '100%',
    alignItems: 'center',
    borderWidth: 1,
    borderColor: 'rgba(255, 255, 255, 0.2)',
  },
  botonSecundarioTexto: {
    color: COLORS.textPrimary,
    fontSize: 14,
    fontWeight: 'bold',
    opacity: 0.7,
  },
});