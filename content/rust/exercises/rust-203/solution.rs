fn en_comun(una: &[char], otra: &[char]) -> usize {
    let mut i = 0;
    while i < una.len() && i < otra.len() && una[i] == otra[i] {
        i = i + 1;
    }
    i
}