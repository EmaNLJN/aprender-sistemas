use std::collections::HashMap;

fn faltas(paginas: &[u32], marcos: usize) -> usize {
    let mut ultimo_uso: HashMap<u32, usize> = HashMap::new();
    let mut mas_vieja = 0;
    let mut cuantas = 0;
    for (ahora, &pagina) in paginas.iter().enumerate() {
        if ultimo_uso.insert(pagina, ahora).is_some() {
            continue;
        }
        cuantas += 1;
        if ultimo_uso.len() > marcos {
            while ultimo_uso.get(&paginas[mas_vieja]) != Some(&mas_vieja) {
                mas_vieja += 1;
            }
            ultimo_uso.remove(&paginas[mas_vieja]);
        }
    }
    cuantas
}
