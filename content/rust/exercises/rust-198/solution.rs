fn cajones(fichas: i32, por_cajon: i32) -> i32 {
    if fichas % por_cajon == 0 {
        fichas / por_cajon
    } else {
        fichas / por_cajon + 1
    }
}