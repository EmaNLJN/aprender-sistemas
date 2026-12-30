use std::collections::HashMap;

fn tramo_mas_largo(paginas: &[u32], marcos: usize) -> usize {
    let mut veces: HashMap<u32, usize> = HashMap::new();
    let mut desde = 0;
    let mut mas_largo = 0;
    for (hasta, &pagina) in paginas.iter().enumerate() {
        *veces.entry(pagina).or_insert(0) += 1;
        while veces.len() > marcos {
            let sale = paginas[desde];
            desde += 1;
            let quedan = veces.entry(sale).or_insert(0);
            *quedan -= 1;
            if *quedan == 0 {
                veces.remove(&sale);
            }
        }
        mas_largo = mas_largo.max(hasta + 1 - desde);
    }
    mas_largo
}
