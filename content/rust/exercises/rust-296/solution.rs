fn cuanta_memoria(programas: &[u64], tamano: u64) -> u64 {
    let mut total = 0;
    for programa in programas {
        let paginas = programa.div_ceil(tamano);
        total = total + paginas * (tamano + 8);
    }
    total
}