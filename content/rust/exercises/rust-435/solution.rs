use std::collections::{HashSet, VecDeque};

fn fallos(paginas: &[u32], lugares: usize) -> usize {
    let mut anotadas = HashSet::new();
    let mut en_orden = VecDeque::new();
    let mut total = 0;
    for &pagina in paginas {
        if pagina == 0 {
            anotadas = HashSet::new();
            en_orden.clear();
        } else if !anotadas.contains(&pagina) {
            total += 1;
            anotadas.insert(pagina);
            en_orden.push_back(pagina);
            if en_orden.len() > lugares {
                let vieja = en_orden.pop_front().unwrap();
                anotadas.remove(&vieja);
            }
        }
    }
    total
}
