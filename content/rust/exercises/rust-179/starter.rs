fn no_llaman(personas: usize) -> Vec<usize> {
    let mut quienes: Vec<usize> = Vec::new();
    for i in 0..personas {
        if 2 * i + 2 >= personas {
            quienes.push(i);
        }
    }
    quienes
}