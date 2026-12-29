fn fallas(usos: &[usize], marcos: usize) -> usize {
    let mut fila: Vec<usize> = vec![];
    let mut cuantas = 0;
    for pagina in usos {
        if !fila.contains(pagina) {
            cuantas = cuantas + 1;
            if fila.len() == marcos {
                fila.remove(0);
            }
            fila.push(*pagina);
        }
    }
    cuantas
}