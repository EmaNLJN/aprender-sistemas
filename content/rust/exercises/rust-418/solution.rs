fn casas_en_la_vuelta(papeles: &[usize]) -> usize {
    // En qué paso se llegó a cada casa; 0 es que todavía no se llegó.
    let mut llegada = vec![0; papeles.len()];
    let mut casa = 0;
    let mut paso = 1;
    while llegada[casa] == 0 {
        llegada[casa] = paso;
        casa = papeles[casa];
        paso += 1;
    }
    paso - llegada[casa]
}
