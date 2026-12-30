fn pico(pide: &[u64], suelta: &[u64], cuanto: &[u64]) -> u64 {
    let mut cambios: Vec<(u64, i64)> = Vec::new();
    for pedazo in 0..pide.len() {
        cambios.push((pide[pedazo], cuanto[pedazo] as i64));
        cambios.push((suelta[pedazo], -(cuanto[pedazo] as i64)));
    }
    cambios.sort();
    let mut ocupada = 0;
    let mut mayor = 0;
    for (_, cambio) in cambios {
        ocupada += cambio;
        mayor = mayor.max(ocupada);
    }
    mayor as u64
}
