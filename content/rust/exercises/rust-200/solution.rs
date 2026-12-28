fn en_cual(empieza: &[i32], buscado: i32) -> usize {
    let mut i = 0;
    while i < empieza.len() && empieza[i] <= buscado {
        i = i + 1;
    }
    i
}