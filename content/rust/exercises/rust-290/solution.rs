fn sin_pareja(medias: &[u32]) -> u32 {
    let mut junto = 0;
    for media in medias {
        junto = junto ^ media;
    }
    junto
}