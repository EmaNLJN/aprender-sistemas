fn distinto(mio: &[i32], otro: &[i32]) -> (usize, i32) {
    let mut lugar = 0;
    let mut comparaciones = 0;
    while 2 * lugar + 1 < mio.len() {
        if mio[2 * lugar + 1] != otro[2 * lugar + 1] {
            lugar = 2 * lugar + 1;
        } else {
            lugar = 2 * lugar + 2;
        }
        comparaciones = comparaciones + 1;
    }
    (lugar - mio.len() / 2, comparaciones)
}