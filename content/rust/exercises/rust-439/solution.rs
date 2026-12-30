use std::collections::BinaryHeap;

fn pedidos_que_entran(huecos: &[u64], pedidos: &[u64]) -> usize {
    let mut libres: BinaryHeap<u64> = huecos.iter().copied().collect();
    let mut entraron = 0;
    for &pedido in pedidos {
        if let Some(mut mayor) = libres.peek_mut() {
            if *mayor >= pedido {
                *mayor -= pedido;
                entraron += 1;
            }
        }
    }
    entraron
}
