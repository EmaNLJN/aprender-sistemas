use std::cmp::Reverse;
use std::collections::BinaryHeap;

fn la_espera_mas_larga(minutos: &[u32]) -> usize {
    let mut sala = BinaryHeap::new();
    let mut mas_larga = 0;
    for (ahora, &urgencia) in minutos.iter().enumerate() {
        if urgencia > 0 {
            sala.push((urgencia, Reverse(ahora)));
        } else if let Some((_, Reverse(llegada))) = sala.pop() {
            mas_larga = mas_larga.max(ahora - llegada);
        }
    }
    mas_larga
}
