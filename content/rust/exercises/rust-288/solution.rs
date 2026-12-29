fn votos_a_favor(votos: u32) -> u32 {
    let mut pendientes = votos;
    let mut total = 0;
    while pendientes != 0 {
        pendientes = pendientes & (pendientes - 1);
        total = total + 1;
    }
    total
}