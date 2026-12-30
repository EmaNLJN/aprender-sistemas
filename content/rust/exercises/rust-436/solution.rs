use std::collections::{HashMap, HashSet};

fn cuantas_copias(programas: usize, escrituras: &[(usize, u32)]) -> usize {
    let mut ya_escribieron: HashSet<(usize, u32)> = HashSet::new();
    let mut copias_de_pagina: HashMap<u32, usize> = HashMap::new();
    let mut copias = 0;
    for &(programa, pagina) in escrituras {
        if !ya_escribieron.insert((programa, pagina)) {
            continue;
        }
        let de_esta = copias_de_pagina.entry(pagina).or_insert(0);
        if *de_esta < programas - 1 {
            *de_esta += 1;
            copias += 1;
        }
    }
    copias
}
