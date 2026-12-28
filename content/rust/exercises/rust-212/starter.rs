fn distinto(mio: &[i32], otro: &[i32]) -> (usize, i32) {
    let mut lugar = 0;
    let mut comparaciones = 0;
    while 2 * lugar + 1 < mio.len() {
        todo!("elegir por qué lado bajar");
    }
    (lugar - mio.len() / 2, comparaciones)
}