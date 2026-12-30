use std::collections::HashSet;

fn cuantas_tablas(paginas: &[u64]) -> usize {
    let mut total = 1;
    for cables in [9, 18, 27] {
        let caminos: HashSet<u64> = paginas.iter().map(|pagina| pagina >> cables).collect();
        total += caminos.len();
    }
    total
}
