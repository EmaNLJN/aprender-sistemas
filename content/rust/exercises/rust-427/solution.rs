use std::cmp::Reverse;
use std::collections::BinaryHeap;

fn suma_de_esperas(llega: &[u64], dura: &[u64], prioridad: &[u32]) -> u64 {
    let mut falta = dura.to_vec();
    let mut pendientes = BinaryHeap::new();
    let mut ahora = 0;
    let mut proximo = 0;
    let mut suma = 0;
    while proximo < llega.len() || !pendientes.is_empty() {
        if pendientes.is_empty() {
            ahora = ahora.max(llega[proximo]);
        }
        while proximo < llega.len() && llega[proximo] <= ahora {
            pendientes.push((prioridad[proximo], Reverse(proximo)));
            proximo += 1;
        }
        let &(_, Reverse(timbre)) = pendientes.peek().unwrap();
        let mut rato = falta[timbre];
        if proximo < llega.len() {
            rato = rato.min(llega[proximo] - ahora);
        }
        ahora += rato;
        falta[timbre] -= rato;
        if falta[timbre] == 0 {
            pendientes.pop();
            suma += ahora - llega[timbre] - dura[timbre];
        }
    }
    suma
}
