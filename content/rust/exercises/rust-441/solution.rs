use std::collections::{HashMap, HashSet, VecDeque};

fn cuanto_tarda(paginas: &[u32], atajos: usize, marcos: usize) -> u64 {
    let mut en_memoria: HashSet<u32> = HashSet::new();
    let mut entradas: VecDeque<u32> = VecDeque::new();
    let mut cuaderno: HashMap<u32, usize> = HashMap::new();
    let mut anotadas: VecDeque<(u32, usize)> = VecDeque::new();
    let mut tiempo = 0;
    for (pedido, &pagina) in paginas.iter().enumerate() {
        if cuaderno.contains_key(&pagina) {
            tiempo += 1;
            continue;
        }
        if en_memoria.contains(&pagina) {
            tiempo += 5;
        } else {
            tiempo += 1005;
            if en_memoria.len() == marcos {
                if let Some(vieja) = entradas.pop_front() {
                    en_memoria.remove(&vieja);
                    cuaderno.remove(&vieja);
                }
            }
            en_memoria.insert(pagina);
            entradas.push_back(pagina);
        }
        if atajos == 0 {
            continue;
        }
        if cuaderno.len() == atajos {
            while let Some((vieja, cuando)) = anotadas.pop_front() {
                if cuaderno.get(&vieja) == Some(&cuando) {
                    cuaderno.remove(&vieja);
                    break;
                }
            }
        }
        cuaderno.insert(pagina, pedido);
        anotadas.push_back((pagina, pedido));
    }
    tiempo
}
