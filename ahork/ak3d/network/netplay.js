// RESERVADO PARA UNA FASE FUTURA: combate online en 3D.
// La simulación ya está preparada: es determinista, su estado se copia con snapshot()/restore() y solo
// depende de las entradas [bitsJ1, bitsJ2] de cada frame. Un netcode con rollback solo necesita:
//   1) enviar los bits locales de cada frame por el canal realtime de Supabase,
//   2) predecir los del rival (repetir los últimos), y
//   3) al llegar los reales: restore(snapshot del frame), volver a simular con las entradas correctas.
// dev/sim-test.mjs ya comprueba que snapshot + repetir entradas da exactamente el mismo estado.
export const NETPLAY_READY = false;
