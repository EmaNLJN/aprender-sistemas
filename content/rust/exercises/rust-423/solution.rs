fn salida(entradas: &[bool], compuertas: &[(usize, usize)]) -> bool {
    let mut cables = entradas.to_vec();
    for &(uno, otro) in compuertas {
        cables.push(!(cables[uno] && cables[otro]));
    }
    cables[cables.len() - 1]
}
