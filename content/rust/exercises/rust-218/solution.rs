fn seguir(calle: &[usize], primera: usize, papeles: usize) -> usize {
    let mut actual = primera;
    for _ in 0..papeles {
        actual = calle[actual];
    }
    calle[actual]
}