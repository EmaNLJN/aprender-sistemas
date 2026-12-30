fn viajes(marcos: &[u32], desde: u64, cuantos: u64) -> u64 {
    if cuantos == 0 {
        return 0;
    }
    let primera = (desde / 4096) as usize;
    let ultima = ((desde + cuantos - 1) / 4096) as usize;
    let mut total = 0;
    for pagina in primera..=ultima {
        if marcos[pagina] == 0 {
            return 0;
        }
        if pagina == primera || marcos[pagina] != marcos[pagina - 1] + 1 {
            total += 1;
        }
    }
    total
}
