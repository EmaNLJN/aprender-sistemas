fn contar_fallos(paginas: &[usize]) -> usize {
    let mut ganchos: [Option<usize>; 4] = [None; 4];
    let mut fallos = 0;
    for pagina in paginas {
        let gancho = pagina & 3;
        if ganchos[gancho] != Some(*pagina) {
            fallos = fallos + 1;
            ganchos[gancho] = Some(*pagina);
        }
    }
    fallos
}